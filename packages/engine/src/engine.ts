import { buildDeck, cardPoints } from './deck';
import { drawPunishment, punishmentsFor } from './punishment';
import { canTeamUp, sameTeam, teamsFor } from './teams';
import { canPlay, canStack, nextSeat, type Table } from './legal';
import { randomInt, shuffle } from './rng';
import type {
  Action,
  Card,
  Color,
  ErrorCode,
  GameEvent,
  GameState,
  Pending,
  PunishmentKind,
  Result,
  Rules,
  Seat,
} from './types';

// 'ignored': a legal action that changes nothing, such as "Siji!" with three cards.
type Outcome = ErrorCode | 'ignored' | null;

const hitAmount = { draw2: 2, wild4: 4 } as const;

export const defaultRules: Rules = {
  match: 'one',
  pointsTarget: 500,
  handSize: 7,
  stack: false,
  wild4OnDraw2: false,
  challenge: false,
  drawUntil: false,
  teams: false,
  punishment: false,
  callPenalty: 2,
  sevenZero: false,
  timer: 0,
  duration: 0,
};

export const minPlayers = 2;
export const maxPlayers = 10;

function matchTarget(rules: Rules): number {
  if (rules.match === 'points') return rules.pointsTarget;
  if (rules.match === 'bestOf3') return 2;
  return 0;
}

export function createGame(rules: Rules, rngState: number[], players = minPlayers): GameState {
  const valid = rngState.every((n) => Number.isInteger(n) && n >= 0 && n <= 0xffffffff);
  if (rngState.length !== 4 || !valid) throw new Error('rngState must contain four uint32 numbers');
  if (!Number.isInteger(players) || players < minPlayers || players > maxPlayers) {
    throw new Error(`A game has ${minPlayers} to ${maxPlayers} seats`);
  }
  const perSeat = <T>(value: () => T) => Array.from({ length: players }, value);
  return {
    rev: 0,
    rules,
    phase: 'lobby',
    pausedFrom: null,
    turn: 0,
    direction: 1,
    activeColor: 'koral',
    hands: perSeat(() => []),
    out: perSeat(() => false),
    teams: null,
    drawPile: buildDeck(),
    discard: [],
    drawnCardId: null,
    pending: null,
    catchable: null,
    called: perSeat(() => false),
    timeouts: perSeat(() => 0),
    timeUp: false,
    scores: perSeat(() => 0),
    round: 0,
    winner: null,
    punishments: null,
    rngState: warmUp(rngState),
  };
}

// Early sfc32 outputs from small seeds look alike, so discard a few first.
function warmUp(seed: number[]): number[] {
  const rngState = [...seed];
  for (let i = 0; i < 15; i++) randomInt(rngState, 1);
  return rngState;
}

export function apply(state: GameState, seat: Seat, action: Action): Result {
  if ('rev' in action && action.rev !== undefined && action.rev !== state.rev) {
    return { ok: false, code: 'stale_rev' };
  }
  if (seat >= state.hands.length) return { ok: false, code: 'illegal_action' };
  // This copy may be mutated directly; if the action is rejected, the copy is discarded.
  const s = copy(state);
  const events: GameEvent[] = [];
  const outcome = step(s, seat, action, events);
  if (outcome === 'ignored') return { ok: true, state, events: [] };
  if (outcome) return { ok: false, code: outcome };
  if (s.timeUp && s.phase === 'turn' && endedTurn(state, s, action)) settle(s, events);
  s.rev = state.rev + 1;
  return { ok: true, state: s, events };
}

// "Siji!", a catch, or drawing on until a card fits leaves the same turn in progress.
function endedTurn(before: GameState, after: GameState, action: Action): boolean {
  if (after.turn !== before.turn) return true;
  return ['play', 'keep', 'accept', 'challenge', 'timeout'].includes(action.type);
}

// The match time is up and a turn is over: the fewest points left win, then the fewest cards.
// A team counts per player still in, so a player who leaves does not take points off the team.
// If the lead is still shared, play goes on until the next turn is over.
function settle(s: GameState, events: GameEvent[]): void {
  const players = playing(s);
  const sides = players
    .filter((seat) => players.find((player) => sameTeam(s, player, seat)) === seat)
    .map((seat) => {
      const members = players.filter((player) => sameTeam(s, player, seat));
      const cards = members.flatMap((player) => s.hands[player] ?? []);
      const points = cards.reduce((sum, card) => sum + cardPoints(card), 0);
      return { seat, points: points / members.length, cards: cards.length / members.length };
    })
    .sort((one, other) => one.points - other.points || one.cards - other.cards);
  const [best, second] = sides;
  if (!best || !second) return;
  if (best.points === second.points && best.cards === second.cards) events.push({ type: 'tied' });
  else endRound(s, best.seat, events);
}

function copy(state: GameState): GameState {
  return {
    ...state,
    hands: state.hands.map((hand) => [...hand]),
    out: [...state.out],
    drawPile: [...state.drawPile],
    discard: [...state.discard],
    pending: state.pending && { ...state.pending },
    called: [...state.called],
    timeouts: [...state.timeouts],
    scores: [...state.scores],
    // Absent from a room saved before the rule existed.
    punishments: state.punishments?.map((one) => ({ ...one })) ?? null,
    rngState: [...state.rngState],
  };
}

const seatsOf = (s: GameState) => s.hands.map((_, index) => index as Seat);
const playing = (s: GameState) => seatsOf(s).filter((seat) => !s.out[seat]);

const next = nextSeat;

function step(s: GameState, seat: Seat, action: Action, events: GameEvent[]): Outcome {
  switch (action.type) {
    case 'nextRound':
      return nextRound(s, events);
    case 'start':
      return start(s, action.seats, events);
    case 'setRules':
      return setRules(s, action.rules, events);
    case 'punish':
      return punish(s, seat, action.index, action.kind);
    case 'swapCard':
      return swapCard(s, seat, action.index);
    case 'pause':
      return pause(s, events);
    case 'resume':
      return resume(s, events);
    case 'forfeit':
      return forfeit(s, seat, events);
  }
  if (s.phase !== 'turn' && s.phase !== 'drawn' && s.phase !== 'respond') return 'illegal_action';
  if (s.out[seat]) return 'illegal_action';
  if (action.type === 'timeUp') return timeUp(s, events);
  if (action.type === 'call') return call(s, seat, events);
  if (action.type === 'catch') return catchPlayer(s, seat, events);
  if (seat !== s.turn) return 'not_your_turn';

  // Any action closes the chance to catch.
  s.catchable = null;
  if (action.type === 'timeout') return timeout(s, seat, events);
  const outcome = decide(s, seat, action, events);
  if (!outcome) s.timeouts[seat] = 0;
  return outcome;
}

function decide(s: GameState, seat: Seat, action: Action, events: GameEvent[]): Outcome {
  switch (action.type) {
    case 'play':
      return play(s, seat, action, events);
    case 'draw':
      return s.phase === 'turn' ? draw(s, seat, events) : 'illegal_action';
    case 'keep':
      return s.phase === 'drawn' ? keep(s, seat, events) : 'illegal_action';
    case 'accept':
      return s.phase === 'respond' ? accept(s, seat, events) : 'illegal_action';
    case 'challenge':
      return challenge(s, seat, events);
    default:
      return 'illegal_action';
  }
}

function play(
  s: GameState,
  seat: Seat,
  action: { cardId: string; color?: Color; target?: Seat },
  events: GameEvent[],
): Outcome {
  const hand = s.hands[seat] ?? [];
  const card = hand.find((c) => c.id === action.cardId);
  if (!card) return 'illegal_card';
  if (s.phase === 'drawn' && card.id !== s.drawnCardId) return 'illegal_card';
  const table = tableOf(s, seat);
  const fromCount = s.pending ? (s.hands[s.pending.from]?.length ?? 0) : 0;
  const allowed =
    s.phase === 'respond'
      ? canStack(table, s.pending?.kind, fromCount, card)
      : canPlay(table, card);
  if (!allowed) return 'illegal_card';
  const activeColor = card.color ?? action.color;
  if (!activeColor) return 'illegal_action';
  const swap = swapFor(s, seat, card, hand.length === 1, action.target);
  if (swap === 'illegal_action') return swap;

  const bluff = card.face.kind === 'wild4' && hand.some((c) => c.color === s.activeColor);
  hand.splice(hand.indexOf(card), 1);
  s.discard.push(card);
  s.activeColor = activeColor;
  s.drawnCardId = null;
  events.push({ type: 'played', seat, card, color: activeColor });
  if (hand.length === 1) s.catchable = seat;

  if (s.pending) return stack(s, seat, card, events);
  const kind = card.face.kind;
  if (kind === 'draw2' || kind === 'wild4') return hit(s, seat, kind, bluff, events);
  s.phase = 'turn';
  s.turn = turnAfter(s, seat, kind);
  if (hand.length === 0) endRound(s, seat, events);
  else if (swap) swapHands(s, seat, swap, events);
  return null;
}

// Skip passes over the next player. Reverse flips the order, and with two players acts as skip.
function turnAfter(s: GameState, seat: Seat, kind: Card['face']['kind']): Seat {
  if (kind === 'reverse' && playing(s).length > 2) {
    s.direction = s.direction === 1 ? -1 : 1;
    return next(s, seat);
  }
  if (kind === 'skip' || kind === 'reverse') return next(s, next(s, seat));
  return next(s, seat);
}

type Swap = { kind: 'seven'; with: Seat } | { kind: 'zero' };

// With the 7-0 rule, a 7 swaps with a chosen player (with two players, the other one) and a 0
// passes every hand along. A last card ends the round instead, so it swaps nothing.
function swapFor(
  s: GameState,
  seat: Seat,
  card: Card,
  lastCard: boolean,
  target: Seat | undefined,
): Swap | null | 'illegal_action' {
  if (!s.rules.sevenZero || lastCard || card.face.kind !== 'number') return null;
  if (card.face.value === 0) return { kind: 'zero' };
  if (card.face.value !== 7) return null;
  const others = playing(s).filter((other) => other !== seat);
  const chosen = others.length === 1 ? others[0] : target;
  if (chosen === undefined || !others.includes(chosen)) return 'illegal_action';
  return { kind: 'seven', with: chosen };
}

// The Siji mark moves with its hand, and the swap itself is never caught.
function swapHands(s: GameState, seat: Seat, swap: Swap, events: GameEvent[]): void {
  const moves: [giver: Seat, receiver: Seat][] =
    swap.kind === 'seven'
      ? [
          [seat, swap.with],
          [swap.with, seat],
        ]
      : playing(s).map((giver) => [giver, next(s, giver)]);
  const hands = [...s.hands];
  const called = [...s.called];
  for (const [giver, receiver] of moves) {
    hands[receiver] = s.hands[giver] ?? [];
    called[receiver] = s.called[giver] ?? false;
  }
  s.hands = hands;
  s.called = called;
  s.catchable = null;
  const seats = swap.kind === 'seven' ? [seat, swap.with].sort() : playing(s);
  events.push({ type: 'swapped', seats });
}

function tableOf(s: GameState, seat: Seat): Table {
  return {
    rules: s.rules,
    activeColor: s.activeColor,
    top: s.discard.at(-1) ?? null,
    hand: s.hands[seat] ?? [],
  };
}

function hit(
  s: GameState,
  seat: Seat,
  kind: Pending['kind'],
  bluff: boolean,
  events: GameEvent[],
): Outcome {
  const lastCard = s.hands[seat]?.length === 0;
  const canChallenge = kind === 'wild4' && s.rules.challenge;
  const target = next(s, seat);
  if (canChallenge || (s.rules.stack && !lastCard)) {
    s.pending = { kind, total: hitAmount[kind], from: seat, canChallenge, bluff };
    s.phase = 'respond';
    s.turn = target;
    return null;
  }
  drawCards(s, target, hitAmount[kind], events);
  s.phase = 'turn';
  s.turn = next(s, target);
  if (lastCard) endRound(s, seat, events);
  return null;
}

function stack(s: GameState, seat: Seat, card: Card, events: GameEvent[]): Outcome {
  const pending = s.pending;
  if (!pending || (card.face.kind !== 'draw2' && card.face.kind !== 'wild4')) return 'illegal_card';
  pending.kind = card.face.kind;
  pending.total += hitAmount[card.face.kind];
  pending.from = seat;
  pending.canChallenge = false;
  pending.bluff = false;
  if (s.hands[seat]?.length === 0) {
    drawCards(s, next(s, seat), pending.total, events);
    endRound(s, seat, events);
    return null;
  }
  s.turn = next(s, seat);
  return null;
}

function accept(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  if (!s.pending) return 'illegal_action';
  drawCards(s, seat, s.pending.total, events);
  s.pending = null;
  return passTurnFrom(s, seat, events);
}

function challenge(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  const pending = s.pending;
  if (s.phase !== 'respond' || !pending?.canChallenge) return 'illegal_action';
  s.pending = null;
  events.push({ type: 'challenged', seat, bluff: pending.bluff });
  if (pending.bluff) {
    drawCards(s, pending.from, pending.total, events);
    s.phase = 'turn';
    s.turn = seat;
    return null;
  }
  drawCards(s, seat, pending.total + 2, events);
  return passTurnFrom(s, seat, events);
}

// The turn passes to the next player. A player with no cards left (after a last-card +4 that
// waited for a challenge) wins the round.
function passTurnFrom(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  s.phase = 'turn';
  s.turn = next(s, seat);
  s.drawnCardId = null;
  const emptied = playing(s).find((player) => s.hands[player]?.length === 0);
  if (emptied !== undefined) endRound(s, emptied, events);
  return null;
}

function draw(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  const table = tableOf(s, seat);
  const untilPlayable = s.rules.drawUntil && !table.hand.some((c) => canPlay(table, c));
  const card = drawOne(s, seat, events);
  events.push({ type: 'drew', seat, count: card ? 1 : 0 });

  if (card && canPlay(table, card)) {
    s.phase = 'drawn';
    s.drawnCardId = card.id;
    return null;
  }
  // Still nothing fits: the same player draws again.
  if (card && untilPlayable) return null;
  return passTurnFrom(s, seat, events);
}

function keep(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  events.push({ type: 'kept', seat });
  return passTurnFrom(s, seat, events);
}

function timeout(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  s.timeouts[seat] = (s.timeouts[seat] ?? 0) + 1;
  if ((s.timeouts[seat] ?? 0) >= 3) return removePlayer(s, seat, events);
  if (s.phase === 'drawn') return keep(s, seat, events);
  if (s.phase === 'respond') return accept(s, seat, events);
  drawCards(s, seat, 1, events);
  return passTurnFrom(s, seat, events);
}

function timeUp(s: GameState, events: GameEvent[]): Outcome {
  if (s.timeUp || !s.rules.duration || s.rules.match !== 'one') return 'illegal_action';
  s.timeUp = true;
  events.push({ type: 'timeUp' });
  return null;
}

function call(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  const late = s.catchable === seat;
  if (!late && (s.called[seat] || s.hands[seat]?.length !== 1)) return 'ignored';
  s.called[seat] = true;
  s.catchable = null;
  events.push({ type: 'called', seat });
  return null;
}

function catchPlayer(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  const caught = s.catchable;
  if (caught === null || sameTeam(s, caught, seat)) return 'illegal_action';
  s.catchable = null;
  events.push({ type: 'caught', seat: caught });
  drawCards(s, caught, s.rules.callPenalty, events);
  return null;
}

function drawCards(s: GameState, seat: Seat, n: number, events: GameEvent[]): void {
  let count = 0;
  while (count < n && drawOne(s, seat, events)) count++;
  events.push({ type: 'drew', seat, count });
}

// Draw pile empty: reshuffle the discards, keep the top card. Both empty: no card.
function drawOne(s: GameState, seat: Seat, events: GameEvent[]): Card | undefined {
  if (s.drawPile.length === 0 && s.discard.length > 1) {
    s.drawPile = s.discard.splice(0, s.discard.length - 1);
    shuffle(s.rngState, s.drawPile);
    events.push({ type: 'reshuffled' });
  }
  const card = s.drawPile.pop();
  const hand = s.hands[seat];
  if (!card || !hand) return undefined;
  hand.push(card);
  if (hand.length > 1) s.called[seat] = false;
  return card;
}

function endRound(s: GameState, winner: Seat, events: GameEvent[]): void {
  const won = (seat: number) => sameTeam(s, winner, seat as Seat);
  const points = s.hands
    .filter((_, seat) => !won(seat))
    .flat()
    .reduce((sum, card) => sum + cardPoints(card), 0);
  const gained = { one: 0, bestOf3: 1, points }[s.rules.match];
  s.scores = s.scores.map((score, seat) => (won(seat) ? score + gained : score));
  s.winner = winner;
  s.pending = null;
  s.catchable = null;
  s.drawnCardId = null;
  s.phase = 'roundOver';
  events.push({ type: 'roundOver', winner, points });
  if ((s.scores[winner] ?? 0) >= matchTarget(s.rules)) endMatch(s, winner, events);
}

function endMatch(s: GameState, winner: Seat, events: GameEvent[]): Outcome {
  s.phase = 'matchOver';
  s.pausedFrom = null;
  s.winner = winner;
  s.pending = null;
  s.catchable = null;
  s.drawnCardId = null;
  s.punishments = s.rules.punishment ? punishmentsFor(s, winner) : null;
  events.push({ type: 'matchOver', winner });
  return null;
}

function punish(s: GameState, seat: Seat, index: number, kind: PunishmentKind): Outcome {
  const punishment = s.punishments?.[index];
  if (!punishment?.seats.includes(seat) || punishment.kind) return 'illegal_action';
  punishment.card = drawPunishment(s, kind);
  punishment.kind = kind;
  return null;
}

function swapCard(s: GameState, seat: Seat, index: number): Outcome {
  const punishment = s.punishments?.[index];
  if (!punishment?.seats.includes(seat) || !punishment.kind || punishment.swapped) {
    return 'illegal_action';
  }
  punishment.card = drawPunishment(s, punishment.kind);
  punishment.swapped = true;
  return null;
}

function nextRound(s: GameState, events: GameEvent[]): Outcome {
  if (s.phase !== 'lobby' && s.phase !== 'roundOver' && s.phase !== 'matchOver') {
    return 'illegal_action';
  }
  // A new match on one device: everyone is in.
  if (s.phase !== 'roundOver') return newMatch(s, seatsOf(s), events);
  return beginRound(s, events);
}

function start(s: GameState, seats: Seat[], events: GameEvent[]): Outcome {
  if (s.phase !== 'lobby' && s.phase !== 'matchOver') return 'illegal_action';
  const valid = seats.every(
    (seat, index) => seat < s.hands.length && seats.indexOf(seat) === index,
  );
  if (!valid || seats.length < minPlayers) return 'illegal_action';
  return newMatch(s, seats, events);
}

// Between matches only: a match keeps the rules it started with.
function setRules(s: GameState, rules: Rules, events: GameEvent[]): Outcome {
  if (s.phase !== 'lobby' && s.phase !== 'matchOver') return 'illegal_action';
  s.rules = rules;
  events.push({ type: 'rulesChanged' });
  return null;
}

function newMatch(s: GameState, seats: Seat[], events: GameEvent[]): Outcome {
  if (s.rules.teams && !canTeamUp(seats.length)) return 'illegal_action';
  s.out = seatsOf(s).map((seat) => !seats.includes(seat));
  s.teams = s.rules.teams ? teamsFor(s.hands.length, seats) : null;
  s.scores = s.scores.map(() => 0);
  s.round = 0;
  s.punishments = null;
  s.timeUp = false;
  return beginRound(s, events);
}

// First round: random first player. After that, the player after the round winner goes first;
// with two players that is the loser.
function beginRound(s: GameState, events: GameEvent[]): Outcome {
  s.direction = 1;
  const players = playing(s);
  const random = () => players[randomInt(s.rngState, players.length)] ?? 0;
  const first = s.winner === null ? random() : next(s, s.winner);
  deal(s, first);
  events.push({ type: 'roundStarted', round: s.round, turn: first });
  return null;
}

function deal(s: GameState, first: Seat): void {
  const cards = [...s.hands.flat(), ...s.drawPile, ...s.discard];
  shuffle(s.rngState, cards);
  s.hands = seatsOf(s).map((seat) => (s.out[seat] ? [] : cards.splice(-s.rules.handSize)));
  // Redraw the opening card until it is a number; others go back and are reshuffled.
  let top = cards.pop();
  while (top && top.face.kind !== 'number') {
    cards.push(top);
    shuffle(s.rngState, cards);
    top = cards.pop();
  }
  if (!top?.color) throw new Error('The deck has no number cards');
  s.discard = [top];
  s.drawPile = cards;
  s.activeColor = top.color;
  s.phase = 'turn';
  s.pausedFrom = null;
  s.turn = first;
  s.round += 1;
  s.winner = null;
  s.pending = null;
  s.drawnCardId = null;
  s.catchable = null;
  s.called = s.called.map(() => false);
  s.timeouts = s.timeouts.map(() => 0);
}

function pause(s: GameState, events: GameEvent[]): Outcome {
  if (s.phase === 'lobby' || s.phase === 'paused' || s.phase === 'matchOver') {
    return 'illegal_action';
  }
  s.pausedFrom = s.phase;
  s.phase = 'paused';
  events.push({ type: 'paused' });
  return null;
}

function resume(s: GameState, events: GameEvent[]): Outcome {
  if (s.phase !== 'paused' || !s.pausedFrom) return 'illegal_action';
  s.phase = s.pausedFrom;
  s.pausedFrom = null;
  events.push({ type: 'resumed' });
  return null;
}

// Seat `seat` left, or is treated as having left.
function forfeit(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  if (s.phase === 'lobby' || s.phase === 'matchOver' || s.out[seat]) return 'illegal_action';
  return removePlayer(s, seat, events);
}

// With one player or one team left after this, they win the match. Otherwise the player is
// out: their cards go back into the draw pile and the others play on. A penalty waiting for
// them lapses.
function removePlayer(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  const others = playing(s).filter((player) => player !== seat);
  const [survivor] = others;
  if (survivor !== undefined && others.every((player) => sameTeam(s, survivor, player))) {
    return endMatch(s, survivor, events);
  }
  s.out[seat] = true;
  s.drawPile.push(...(s.hands[seat] ?? []));
  shuffle(s.rngState, s.drawPile);
  s.hands[seat] = [];
  s.called[seat] = false;
  s.timeouts[seat] = 0;
  if (s.catchable === seat) s.catchable = null;
  if (s.pending?.from === seat) s.pending.canChallenge = false;
  events.push({ type: 'removed', seat });

  const deciding = s.phase === 'paused' ? s.pausedFrom : s.phase;
  if (s.turn !== seat || (deciding !== 'turn' && deciding !== 'drawn' && deciding !== 'respond')) {
    return null;
  }
  s.pending = null;
  s.drawnCardId = null;
  s.turn = next(s, seat);
  if (s.phase === 'paused') s.pausedFrom = 'turn';
  else s.phase = 'turn';
  return null;
}
