import {
  maxPlayers,
  minPlayers,
  nextSeat,
  punishmentOf,
  randomInt,
  seedRng,
  swapPunishment,
  takePunishment,
  type Color,
  type ErrorCode,
  type Punishment,
  type PunishmentKind,
  type Seat,
} from '@siji/engine';
import { fallsAt, type Block, type Grip, type Levels, type Slot, type Support } from './balance';
import {
  buildTower,
  drawColor,
  freeSlots,
  isPath,
  isSpent,
  placeBlock,
  pullable,
  pullBlock,
  type PathPoint,
} from './tower';

export type TowerRules = {
  timer: 0 | 20 | 30; // seconds, 0 = off
  punishment: boolean; // whoever made the tower fall takes a card, honest or brave
};
export const defaultTowerRules: TowerRules = { timer: 0, punishment: false };

export const maxGrabs = 3;
const maxTimeouts = 3;

export type TowerPhase = 'lobby' | 'pull' | 'place' | 'paused' | 'matchOver';
// `fell`: someone made the tower fall. `spent`: nothing safe was left, so nobody lost. `left`:
// only one player remained.
export type TowerEnding = 'fell' | 'spent' | 'left';

export type TowerState = {
  rev: number;
  rules: TowerRules;
  phase: TowerPhase;
  pausedFrom: TowerPhase | null; // resumed after a pause
  turn: Seat;
  levels: Levels;
  color: Color | null; // what this turn may pull, null for any
  grabbed: number | null; // the block in the player's grip, still in the tower
  touched: number[]; // blocks grabbed this turn
  known: number[]; // blocks whose grip everyone has seen
  held: Block | null; // pulled out, not placed yet; stays here if the tower fell during the pull
  out: boolean[]; // left the match, or the seat was empty when it started
  timeouts: number[];
  ending: TowerEnding | null; // in matchOver
  loser: Seat | null; // in matchOver
  punishments: Punishment[] | null; // in matchOver, with the punishment rule
  rngState: number[];
};

// rev is only sent for actions that a double tap could send twice.
export type TowerAction =
  | { type: 'grab'; blockId: number; rev?: number }
  | { type: 'pull'; path: PathPoint[]; rev?: number }
  | { type: 'place'; slot: Slot; rev?: number }
  | { type: 'punish'; index: number; kind: PunishmentKind }
  | { type: 'swapCard'; index: number }
  | { type: 'timeout' } // server only
  | { type: 'pause' | 'resume' | 'forfeit' } // server only
  | { type: 'start'; seats: Seat[] } // server only: a new match with only these seats
  | { type: 'setRules'; rules: TowerRules }; // server only: the rules of the next match

// Public information only, because everyone gets it.
export type TowerEvent =
  | { type: 'matchStarted'; turn: Seat }
  | { type: 'grabbed'; seat: Seat; blockId: number; grip: Grip }
  | { type: 'pulled'; seat: Seat; blockId: number; path: PathPoint[]; out: boolean; sway: number }
  | { type: 'placed'; seat: Seat; blockId: number; slot: Slot }
  | { type: 'fell'; seat: Seat; level: Support['level']; lean: Support['lean'] }
  | { type: 'timedOut'; seat: Seat }
  | { type: 'removed'; seat: Seat }
  | { type: 'matchOver'; ending: TowerEnding; loser: Seat | null }
  | { type: 'paused' }
  | { type: 'resumed' }
  | { type: 'rulesChanged' };

export type TowerResult =
  { ok: true; state: TowerState; events: TowerEvent[] } | { ok: false; code: ErrorCode };

type Outcome = ErrorCode | null;

export function createTowerGame(
  rules: TowerRules,
  rngState: number[],
  players = minPlayers,
): TowerState {
  if (!Number.isInteger(players) || players < minPlayers || players > maxPlayers) {
    throw new Error(`A game has ${minPlayers} to ${maxPlayers} seats`);
  }
  return {
    rev: 0,
    rules,
    phase: 'lobby',
    pausedFrom: null,
    turn: 0,
    levels: [],
    color: null,
    grabbed: null,
    touched: [],
    known: [],
    held: null,
    out: Array.from({ length: players }, () => false),
    timeouts: Array.from({ length: players }, () => 0),
    ending: null,
    loser: null,
    punishments: null,
    rngState: seedRng(rngState),
  };
}

export function applyTower(state: TowerState, seat: Seat, action: TowerAction): TowerResult {
  if ('rev' in action && action.rev !== undefined && action.rev !== state.rev) {
    return { ok: false, code: 'stale_rev' };
  }
  if (seat >= state.out.length) return { ok: false, code: 'illegal_action' };
  // This copy may be mutated directly; if the action is rejected, the copy is discarded. The
  // levels and the lists of block ids are replaced, never changed in place.
  const s: TowerState = {
    ...state,
    out: [...state.out],
    timeouts: [...state.timeouts],
    punishments: state.punishments?.map((one) => ({ ...one })) ?? null,
    rngState: [...state.rngState],
  };
  const events: TowerEvent[] = [];
  const code = step(s, seat, action, events);
  if (code) return { ok: false, code };
  s.rev = state.rev + 1;
  return { ok: true, state: s, events };
}

const seatsOf = (s: TowerState) => s.out.map((_, index) => index as Seat);
const playing = (s: TowerState) => seatsOf(s).filter((seat) => !s.out[seat]);
const nextPlayer = (s: TowerState, seat: Seat) => nextSeat({ out: s.out, direction: 1 }, seat);
const between = (s: TowerState) => s.phase === 'lobby' || s.phase === 'matchOver';

function step(s: TowerState, seat: Seat, action: TowerAction, events: TowerEvent[]): Outcome {
  switch (action.type) {
    case 'start':
      return start(s, action.seats, events);
    case 'setRules':
      if (!between(s)) return 'illegal_action';
      s.rules = action.rules;
      events.push({ type: 'rulesChanged' });
      return null;
    case 'punish':
      return takePunishment(s, seat, action.index, action.kind) ? null : 'illegal_action';
    case 'swapCard':
      return swapPunishment(s, seat, action.index) ? null : 'illegal_action';
    case 'pause':
      return pause(s, events);
    case 'resume':
      return resume(s, events);
    case 'forfeit':
      if (between(s) || s.out[seat]) return 'illegal_action';
      return removePlayer(s, seat, events);
  }
  if (s.phase !== 'pull' && s.phase !== 'place') return 'illegal_action';
  if (seat !== s.turn) return 'not_your_turn';
  if (action.type === 'timeout') return timeout(s, seat, events);
  const code = decide(s, seat, action, events);
  if (!code) s.timeouts[seat] = 0;
  return code;
}

type Decision = Extract<TowerAction, { type: 'grab' | 'pull' | 'place' }>;

function decide(s: TowerState, seat: Seat, action: Decision, events: TowerEvent[]): Outcome {
  if (action.type === 'place') return place(s, seat, action.slot, events);
  if (s.phase !== 'pull') return 'illegal_action';
  if (action.type === 'grab') return grab(s, seat, action.blockId, events);
  return pull(s, seat, action.path, events);
}

function start(s: TowerState, seats: Seat[], events: TowerEvent[]): Outcome {
  const valid = seats.every((seat, index) => seat < s.out.length && seats.indexOf(seat) === index);
  if (!between(s) || !valid || seats.length < minPlayers) return 'illegal_action';
  // The loser of the last match goes first, otherwise a random player.
  const loserPlays = s.loser !== null && seats.includes(s.loser);
  const first = loserPlays ? s.loser : seats[randomInt(s.rngState, seats.length)];
  s.out = seatsOf(s).map((seat) => !seats.includes(seat));
  s.timeouts = s.timeouts.map(() => 0);
  s.pausedFrom = null;
  s.levels = buildTower(s.rngState);
  s.known = [];
  s.held = null;
  s.ending = null;
  s.loser = null;
  s.punishments = null;
  beginTurn(s, first ?? 0, events);
  events.unshift({ type: 'matchStarted', turn: s.turn });
  return null;
}

function beginTurn(s: TowerState, seat: Seat, events: TowerEvent[]): void {
  s.turn = seat;
  s.phase = 'pull';
  s.grabbed = null;
  s.touched = [];
  if (isSpent(s.levels)) endMatch(s, 'spent', null, events);
  else s.color = drawColor(s.levels, s.rngState);
}

function grab(s: TowerState, seat: Seat, blockId: number, events: TowerEvent[]): Outcome {
  const block = pullable(s.levels, s.color).find(({ id }) => id === blockId);
  if (!block) return 'illegal_action';
  if (!s.touched.includes(blockId)) {
    if (s.touched.length >= maxGrabs) return 'illegal_action';
    s.touched = [...s.touched, blockId];
  }
  if (!s.known.includes(blockId)) s.known = [...s.known, blockId];
  s.grabbed = blockId;
  events.push({ type: 'grabbed', seat, blockId, grip: block.grip });
  return null;
}

function pull(s: TowerState, seat: Seat, path: PathPoint[], events: TowerEvent[]): Outcome {
  const blockId = s.grabbed;
  if (blockId === null || !isPath(path)) return 'illegal_action';
  const pulled = pullBlock(s.levels, blockId, path);
  if (!pulled) return 'illegal_action';
  s.levels = pulled.levels;
  events.push({
    type: 'pulled',
    seat,
    blockId,
    path,
    out: pulled.held !== null,
    sway: pulled.sway,
  });
  if (pulled.held) {
    s.held = pulled.held;
    s.grabbed = null;
    s.phase = 'place';
  }
  toppleIfUnsteady(s, seat, pulled.sway, events);
  return null;
}

function place(s: TowerState, seat: Seat, slot: Slot, events: TowerEvent[]): Outcome {
  if (!s.held || !freeSlots(s.levels).includes(slot)) return 'illegal_action';
  if (putDown(s, seat, s.held, slot, events)) beginTurn(s, nextPlayer(s, seat), events);
  return null;
}

// Whether the tower still stands afterwards.
function putDown(s: TowerState, seat: Seat, block: Block, slot: Slot, events: TowerEvent[]) {
  s.levels = placeBlock(s.levels, block, slot);
  s.held = null;
  events.push({ type: 'placed', seat, blockId: block.id, slot });
  return !toppleIfUnsteady(s, seat, 0, events);
}

// For a player who ran out of time or left: the first slot the tower can take.
function putDownAnywhere(s: TowerState, seat: Seat, block: Block, events: TowerEvent[]) {
  const free = freeSlots(s.levels);
  const slot = free.find((choice) => !fallsAt(placeBlock(s.levels, block, choice))) ?? free[0] ?? 0;
  return putDown(s, seat, block, slot, events);
}

function toppleIfUnsteady(s: TowerState, seat: Seat, sway: number, events: TowerEvent[]) {
  const failure = fallsAt(s.levels, sway);
  if (!failure) return false;
  events.push({ type: 'fell', seat, level: failure.level, lean: failure.lean });
  endMatch(s, 'fell', seat, events);
  return true;
}

function endMatch(s: TowerState, ending: TowerEnding, loser: Seat | null, events: TowerEvent[]) {
  s.phase = 'matchOver';
  s.pausedFrom = null;
  s.grabbed = null;
  s.ending = ending;
  s.loser = loser;
  if (s.rules.punishment) s.punishments = loser === null ? [] : [punishmentOf([loser])];
  events.push({ type: 'matchOver', ending, loser });
}

function timeout(s: TowerState, seat: Seat, events: TowerEvent[]): Outcome {
  s.timeouts[seat] = (s.timeouts[seat] ?? 0) + 1;
  events.push({ type: 'timedOut', seat });
  if ((s.timeouts[seat] ?? 0) >= maxTimeouts) return removePlayer(s, seat, events);
  if (s.held && !putDownAnywhere(s, seat, s.held, events)) return null;
  beginTurn(s, nextPlayer(s, seat), events);
  return null;
}

// With one player left after this, the match is over. Otherwise the others play on; a block in
// the hand of the player who goes is put down first, which can still make the tower fall.
function removePlayer(s: TowerState, seat: Seat, events: TowerEvent[]): Outcome {
  if (playing(s).length <= minPlayers) {
    endMatch(s, 'left', seat, events);
    return null;
  }
  const paused = s.phase === 'paused';
  if (s.turn === seat && s.held && !putDownAnywhere(s, seat, s.held, events)) return null;
  s.out[seat] = true;
  s.timeouts[seat] = 0;
  events.push({ type: 'removed', seat });
  if (s.turn !== seat) return null;
  beginTurn(s, nextPlayer(s, seat), events);
  if (paused && s.phase === 'pull') {
    s.pausedFrom = s.phase;
    s.phase = 'paused';
  }
  return null;
}

function pause(s: TowerState, events: TowerEvent[]): Outcome {
  if (between(s) || s.phase === 'paused') return 'illegal_action';
  s.pausedFrom = s.phase;
  s.phase = 'paused';
  events.push({ type: 'paused' });
  return null;
}

function resume(s: TowerState, events: TowerEvent[]): Outcome {
  if (s.phase !== 'paused' || !s.pausedFrom) return 'illegal_action';
  s.phase = s.pausedFrom;
  s.pausedFrom = null;
  events.push({ type: 'resumed' });
  return null;
}

// A block whose grip nobody has felt yet does not show it.
export type SeenBlock = Omit<Block, 'grip'> & { grip: Grip | null };
export type TowerView = Omit<TowerState, 'levels' | 'known' | 'rngState'> & {
  seat: Seat | null; // null for a spectator
  levels: SeenBlock[][];
};

// Lists what may be seen, so a field added to the state stays secret until it is added here.
export function towerViewFor(state: TowerState, seat: Seat | null): TowerView {
  return {
    seat,
    rev: state.rev,
    rules: state.rules,
    phase: state.phase,
    pausedFrom: state.pausedFrom,
    turn: state.turn,
    levels: state.levels.map((level) =>
      level.map((block) => ({
        ...block,
        grip: state.known.includes(block.id) ? block.grip : null,
      })),
    ),
    color: state.color,
    grabbed: state.grabbed,
    touched: state.touched,
    held: state.held,
    out: state.out,
    timeouts: state.timeouts,
    ending: state.ending,
    loser: state.loser,
    punishments: state.punishments,
  };
}
