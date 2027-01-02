import { fits, isCounting, sameColor, shelfLimit, shelfSize } from './counting';
import {
  canDare,
  drawChallenge,
  failedCards,
  hasDares,
  jury,
  lacksJudge,
  refusedCards,
  verdict,
} from './dare';
import { buildCountingDeck, buildDeck, buildDishDeck, cardPoints } from './deck';
import { drawPunishment, punishmentsFor } from './punishment';
import { canTeamUp, sameTeam, teamsFor } from './teams';
import { canPlay, canStack, nextSeat, type Table } from './legal';
import {
  canMakeOne,
  earnsRoll,
  clearRoll,
  leavesWith,
  mostSixes,
  copyRace,
  inCart,
  homeSteps,
  isRacing,
  maxRacers,
  pawnsLeft,
  moveInRace,
  raceMoves,
  raceOrder,
  startRace,
  stepsLeft,
} from './racing';
import { compare } from './ranking';
import {
  cardsAside,
  effectOf,
  fullness,
  isRefusing,
  mealOrder,
  plateCount,
  startingTea,
} from './refusing';
import { randomInt, shuffle } from './rng';
import {
  fall,
  clearTurn,
  copyMarket,
  dropDebt,
  idleMove,
  isOwed,
  isTrading,
  leaveMarket,
  maxTraders,
  startMarket,
  trade,
  worthOf,
  type Deal,
} from './trading';
import type {
  Action,
  Card,
  Color,
  ErrorCode,
  GameEvent,
  GameState,
  Judge,
  Market,
  Pending,
  Phase,
  Plate,
  PunishmentKind,
  Race,
  Result,
  Rules,
  Seat,
} from './types';

// 'ignored': a legal action that changes nothing, such as "Siji!" with three cards.
type Outcome = ErrorCode | 'ignored' | null;

const hitAmount = { draw2: 2, wild4: 4 } as const;

export const defaultRules: Rules = {
  game: 'siji',
  match: 'one',
  pointsTarget: 500,
  handSize: 7,
  stack: false,
  wild4OnDraw2: false,
  challenge: false,
  drawUntil: false,
  teams: false,
  punishment: false,
  dare: 'off',
  juryTime: 60,
  board: 'far',
  adult: false,
  callPenalty: 2,
  sevenZero: false,
  timer: 0,
  duration: 0,
};

export const minPlayers = 2;
export const maxPlayers = 10;
export function seatLimit(rules: Rules): number {
  if (isRacing(rules)) return maxRacers;
  return isTrading(rules) ? maxTraders : maxPlayers;
}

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
    dare: null,
    daresSeen: [],
    judge: null,
    shelf: [],
    owed: 0,
    drew: false,
    plates: [],
    taken: perSeat(() => []),
    tea: perSeat(() => 0),
    shouted: perSeat(() => false),
    forced: false,
    aside: [],
    race: null,
    market: null,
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
  const present = seat < state.hands.length || seat === state.judge?.seat;
  if (!present) return { ok: false, code: 'illegal_action' };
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
  if (isRefusing(s.rules)) return finishMeal(s, events);
  if (s.race) return finishRace(s, s.race, events);
  if (s.market) return; // ends with the last one left, whatever the time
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
    // Absent from a room saved before the rule existed, like the punishments below.
    dare: state.dare ? { ...state.dare, votes: [...state.dare.votes] } : null,
    daresSeen: state.daresSeen ?? [],
    judge: state.judge ?? null,
    shelf: (state.shelf ?? []).map(({ card, matched }) => ({ card, matched: [...matched] })),
    owed: state.owed ?? 0,
    drew: state.drew ?? false,
    plates: (state.plates ?? []).map((plate) => ({ ...plate })),
    taken: state.hands.map((_, seat) => [...(state.taken?.[seat] ?? [])]),
    tea: state.hands.map((_, seat) => state.tea?.[seat] ?? 0),
    shouted: state.hands.map((_, seat) => state.shouted?.[seat] ?? false),
    forced: state.forced ?? false,
    aside: [...(state.aside ?? [])],
    race: state.race ? copyRace(state.race) : null,
    market: state.market ? copyMarket(state.market) : null,
    called: [...state.called],
    timeouts: [...state.timeouts],
    scores: [...state.scores],
    punishments: state.punishments?.map((one) => ({ ...one })) ?? null,
    rngState: [...state.rngState],
  };
}

const seatsOf = (s: GameState) => s.hands.map((_, index) => index as Seat);
const playing = (s: GameState) => seatsOf(s).filter((seat) => !s.out[seat]);

const next = nextSeat;

const playPhases: Phase[] = [
  'turn',
  'drawn',
  'respond',
  'dared',
  'judging',
  'reward',
  'place',
  'buy',
  'rent',
  'debt',
  'closing',
  'offer',
];

// A round is under way: the game waits for a move, or for the jury.
export const inPlay = (phase: Phase) => playPhases.includes(phase);

function step(s: GameState, seat: Seat, action: Action, events: GameEvent[]): Outcome {
  switch (action.type) {
    case 'nextRound':
      return nextRound(s, events);
    case 'start':
      return start(s, action, events);
    case 'judge':
      s.judge = action.judge;
      checkJury(s, events);
      return null;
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
  if (!inPlay(s.phase)) return 'illegal_action';
  if (action.type === 'vote') return castVote(s, seat, action, events);
  if (s.out[seat] !== false) return 'illegal_action';
  if (action.type === 'timeUp') return timeUp(s, events);
  if (action.type === 'call') return call(s, seat, events);
  if (action.type === 'catch') return catchPlayer(s, seat, events);
  if (seat !== s.turn) return 'not_your_turn';

  // Any action closes the chance to catch.
  s.catchable = null;
  if (action.type === 'timeout') return timeout(s, seat, events);
  const outcome = deciders[s.rules.game ?? 'siji'](s, seat, action, events);
  if (!outcome) s.timeouts[seat] = 0;
  return outcome;
}

type Decider = (s: GameState, seat: Seat, action: Action, events: GameEvent[]) => Outcome;
// The rule is absent from a room saved before it existed.
const deciders: Record<Rules['game'], Decider> = {
  siji: decide,
  ngitung: decideCounting,
  nolak: decideRefusing,
  sijido: decideRacing,
  juragan: decideTrading,
};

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
    case 'answerDare':
      return s.phase === 'dared' ? answerDare(s, seat, action.brave, events) : 'illegal_action';
    case 'dropCard':
      return s.phase === 'reward' ? dropCard(s, seat, action.cardId, events) : 'illegal_action';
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
  if (s.phase !== 'turn' && s.phase !== 'drawn' && s.phase !== 'respond') return 'illegal_action';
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
  if (kind === 'dare' && hand.length > 0 && canDare(s)) {
    return dareNext(s, seat, events);
  }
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

function dareNext(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  const challenge = drawChallenge(s);
  s.dare = { challenge, from: seat, votes: s.hands.map(() => null) };
  s.phase = 'dared';
  s.turn = next(s, seat);
  events.push({ type: 'dared', seat: s.turn, from: seat, challenge });
  return null;
}

function answerDare(s: GameState, seat: Seat, brave: boolean, events: GameEvent[]): Outcome {
  events.push({ type: 'dareAnswered', seat, brave });
  if (brave) {
    s.phase = 'judging';
    checkJury(s, events);
    return null;
  }
  drawCards(s, seat, refusedCards, events);
  return endDare(s, seat, events);
}

function endDare(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  s.dare = null;
  return passTurnFrom(s, seat, events);
}

function castVote(
  s: GameState,
  seat: Seat,
  { success, challenge }: { success: boolean; challenge: number },
  events: GameEvent[],
): Outcome {
  if (s.phase !== 'judging' || s.dare?.challenge !== challenge) return 'illegal_action';
  if (!jury(s).includes(seat) || typeof s.dare.votes[seat] === 'boolean') return 'illegal_action';
  s.dare.votes[seat] = success;
  events.push({ type: 'voted', seat });
  judge(s, false, events);
  return null;
}

// The jury has changed. Without one the WANI! card was an ordinary wild card after all: the player
// who was dared gets their turn. Otherwise the votes may already settle it. During a pause this
// waits until play goes on.
function checkJury(s: GameState, events: GameEvent[]): void {
  if (s.phase !== 'dared' && s.phase !== 'judging') return;
  if (jury(s).length === 0) return backToTurn(s);
  if (s.phase === 'judging') judge(s, false, events);
}

// Settles the vote once it can no longer change, or `final`: now.
function judge(s: GameState, final: boolean, events: GameEvent[]): void {
  const settled = verdict(s, final);
  if (!settled) return;
  const seat = s.turn;
  events.push({ type: 'judged', seat, ...settled });
  if (!settled.success) {
    drawCards(s, seat, failedCards, events);
    endDare(s, seat, events);
    return;
  }
  // The jury must not hand anyone the round, so a last card stays.
  if ((s.hands[seat]?.length ?? 0) > 1) s.phase = 'reward';
  else endDare(s, seat, events);
}

// The card goes under the pile, so what lies on top does not change.
function dropCard(s: GameState, seat: Seat, cardId: string, events: GameEvent[]): Outcome {
  const hand = s.hands[seat] ?? [];
  const card = hand.find(({ id }) => id === cardId);
  if (!card) return 'illegal_card';
  hand.splice(hand.indexOf(card), 1);
  s.discard.unshift(card);
  events.push({ type: 'droppedCard', seat, card });
  if (hand.length === 1) s.catchable = seat;
  return endDare(s, seat, events);
}

function decideCounting(s: GameState, seat: Seat, action: Action, events: GameEvent[]): Outcome {
  if (action.type === 'place') {
    return s.phase === 'place' ? place(s, seat, action.cardId, events) : 'illegal_action';
  }
  if (s.phase !== 'turn') return 'illegal_action';
  switch (action.type) {
    case 'match':
      return match(s, seat, action, events);
    case 'draw':
      if (s.drew || hasMatched(s)) return 'illegal_action';
      s.drew = true;
      drawCards(s, seat, 1, events);
      return null;
    case 'endTurn':
      return endTurn(s, seat, events);
    default:
      return 'illegal_action';
  }
}

const hasMatched = (s: GameState) => s.shelf.some(({ matched }) => matched.length > 0);

// A match in one color owes the shelf a card, and with two cards the next player draws one.
function match(
  s: GameState,
  seat: Seat,
  { targetId, cardIds }: { targetId: string; cardIds: string[] },
  events: GameEvent[],
): Outcome {
  const spot = s.shelf.find(({ card, matched }) => card.id === targetId && matched.length === 0);
  const hand = s.hands[seat] ?? [];
  const cards = hand.filter(({ id }) => cardIds.includes(id));
  if (!spot || cards.length !== cardIds.length) return 'illegal_card';
  if (cards.length < 1 || cards.length > 2 || !fits(spot.card, cards)) return 'illegal_card';
  s.hands[seat] = hand.filter((card) => !cards.includes(card));
  spot.matched = cards;
  const bonus = sameColor([spot.card, ...cards]);
  events.push({ type: 'matched', seat, target: spot.card, cards, sameColor: bonus });
  if (bonus) s.owed += 1;
  if (bonus && cards.length === 2) drawCards(s, next(s, seat), 1, events);
  if (s.hands[seat]?.length === 0) endRound(s, seat, events);
  return null;
}

function endTurn(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  if (!hasMatched(s)) {
    if (!s.drew) return 'illegal_action';
    s.owed = 1;
  }
  tidyShelf(s, events);
  if (s.owed > 0) s.phase = 'place';
  else closeTurn(s, seat);
  return null;
}

// The matched cards leave the shelf, and new ones take their place.
function tidyShelf(s: GameState, events: GameEvent[]): void {
  const done = s.shelf.filter(({ matched }) => matched.length > 0);
  s.discard.push(...done.flatMap(({ card, matched }) => [card, ...matched]));
  s.shelf = s.shelf.filter(({ matched }) => matched.length === 0);
  const cards: Card[] = [];
  while (s.shelf.length < shelfSize) {
    const card = takeCard(s, events);
    if (!card) break;
    s.shelf.push({ card, matched: [] });
    cards.push(card);
  }
  if (cards.length > 0) events.push({ type: 'shelfFilled', cards });
}

function place(s: GameState, seat: Seat, cardId: string, events: GameEvent[]): Outcome {
  const hand = s.hands[seat] ?? [];
  const card = hand.find(({ id }) => id === cardId);
  if (!card) return 'illegal_card';
  hand.splice(hand.indexOf(card), 1);
  if (s.shelf.length < shelfLimit) s.shelf.push({ card, matched: [] });
  else s.discard.unshift(card);
  events.push({ type: 'placed', seat, card });
  s.owed -= 1;
  if (hand.length === 0) endRound(s, seat, events);
  else if (s.owed === 0) closeTurn(s, seat);
  return null;
}

// The hand grows and shrinks during a turn, so only now can a missing "Siji!" be caught.
function closeTurn(s: GameState, seat: Seat): void {
  if (s.hands[seat]?.length === 1 && !s.called[seat]) s.catchable = seat;
  s.owed = 0;
  s.drew = false;
  s.phase = 'turn';
  s.turn = next(s, seat);
}

function timeoutCounting(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  if (s.phase === 'turn') {
    if (!s.drew && !hasMatched(s)) drawCards(s, seat, 1, events);
    tidyShelf(s, events);
  }
  closeTurn(s, seat);
  return null;
}

function decideRefusing(s: GameState, seat: Seat, action: Action, events: GameEvent[]): Outcome {
  switch (action.type) {
    case 'take':
      return takePlate(s, seat, action.cardId, events);
    case 'refuse':
      return refusePlate(s, seat, action.cardId, events);
    case 'force':
      return forceNext(s, seat, events);
    default:
      return 'illegal_action';
  }
}

// The card and its tea go to the player, and a new card takes its place. The round ends with one
// plate left, which nobody has to eat.
function takePlate(s: GameState, seat: Seat, cardId: string, events: GameEvent[]): Outcome {
  const index = s.plates.findIndex(({ card }) => card.id === cardId);
  const plate = s.plates[index];
  if (!plate) return 'illegal_card';
  s.taken[seat]?.push(plate.card);
  s.tea[seat] = (s.tea[seat] ?? 0) + plate.tea;
  s.forced = false;
  events.push({ type: 'took', seat, card: plate.card, tea: plate.tea });
  const card = s.drawPile.pop();
  if (card) {
    s.plates[index] = { card, tea: 0 };
    events.push({ type: 'served', card });
  } else {
    s.plates.splice(index, 1);
  }
  s.turn = next(s, seat);
  if (s.plates.length < plateCount) finishMeal(s, events);
  return null;
}

const canRefuse = (s: GameState, seat: Seat) => !s.forced && (s.tea[seat] ?? 0) > 0;

function refusePlate(s: GameState, seat: Seat, cardId: string, events: GameEvent[]): Outcome {
  if (!canRefuse(s, seat)) return 'illegal_action';
  const plate = s.plates.find(({ card }) => card.id === cardId);
  if (!plate) return 'illegal_card';
  s.tea[seat] = (s.tea[seat] ?? 0) - 1;
  plate.tea += 1;
  events.push({ type: 'refused', seat, card: plate.card });
  s.turn = next(s, seat);
  return null;
}

// Also the answer of a player who was forced. Everyone has one, so somebody ends up taking.
function forceNext(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  if (s.shouted[seat]) return 'illegal_action';
  s.shouted[seat] = true;
  s.forced = true;
  s.turn = next(s, seat);
  events.push({ type: 'forced', seat: s.turn, from: seat });
  return null;
}

function timeoutRefusing(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  const refusing = canRefuse(s, seat);
  const cost = (plate: Plate) => (refusing ? plate.tea : effectOf(s.taken[seat] ?? [], plate));
  const [best] = [...s.plates].sort((one, other) => cost(one) - cost(other));
  if (!best) return 'illegal_action';
  if (refusing) return refusePlate(s, seat, best.card.id, events);
  return takePlate(s, seat, best.card.id, events);
}

// The least full player wins.
function finishMeal(s: GameState, events: GameEvent[]): void {
  endForLowest(s, (seat) => mealOrder(s.taken[seat] ?? [], s.tea[seat] ?? 0), events);
}

// The player with the lowest order wins the round. A tie goes to whoever would play first now.
function endForLowest(s: GameState, orderOf: (seat: Seat) => number[], events: GameEvent[]): void {
  const seats = s.hands.length;
  const order = (seat: Seat) => [...orderOf(seat), (seat - s.turn + seats) % seats];
  const [winner] = playing(s).sort((one, other) => compare(order(one), order(other)));
  if (winner !== undefined) endRound(s, winner, events);
}

function decideRacing(s: GameState, seat: Seat, action: Action, events: GameEvent[]): Outcome {
  const race = s.race;
  if (!race) return 'illegal_action';
  switch (action.type) {
    case 'roll':
      return roll(s, race, seat, events);
    case 'makeOne':
      return makeOne(race, seat, events);
    case 'move':
      return movePawn(s, race, seat, action.pawn, events);
    default:
      return 'illegal_action';
  }
}

function roll(s: GameState, race: Race, seat: Seat, events: GameEvent[]): Outcome {
  if (race.die !== null) return 'illegal_action';
  const die = 1 + randomInt(s.rngState, 6);
  race.die = die;
  race.sixes = die === leavesWith ? race.sixes + 1 : 0;
  const third = race.sixes === mostSixes;
  const stuck = third || raceMoves(race, seat).length === 0;
  events.push({ type: 'rolled', seat, die, stuck, ...(third && { third }) });
  if (stuck) {
    clearRoll(race);
    s.turn = next(s, seat);
  }
  return null;
}

// "Siji!": the die becomes a 1.
function makeOne(race: Race, seat: Seat, events: GameEvent[]): Outcome {
  const { die } = race;
  if (die === null || !canMakeOne(race, seat)) return 'illegal_action';
  race.die = 1;
  race.shouts[seat] = false;
  events.push({ type: 'madeOne', seat, die });
  return null;
}

function movePawn(
  s: GameState,
  race: Race,
  seat: Seat,
  index: number,
  events: GameEvent[],
): Outcome {
  const move = raceMoves(race, seat).find((one) => one.pawn === index);
  const pawn = race.pawns[seat]?.[index];
  if (!move || !pawn) return 'illegal_action';
  const home = move.to === homeSteps(race);
  const again = earnsRoll(race, move);
  events.push({ type: 'moved', seat, pawn: index, from: pawn.steps, to: move.to, home });
  moveInRace(race, seat, move);
  for (const kicked of move.kicks) events.push({ type: 'kicked', ...kicked, from: seat });
  if (pawnsLeft(race, seat) === 0) endRound(s, seat, events);
  else if (!again) {
    clearRoll(race);
    s.turn = next(s, seat);
  }
  return null;
}

// Rolls and moves the pawn in front until the turn is over, which can take a few extra rolls.
function timeoutRacing(s: GameState, race: Race, seat: Seat, events: GameEvent[]): Outcome {
  const stepsOf = ({ pawn }: { pawn: number }) => race.pawns[seat]?.[pawn]?.steps ?? inCart;
  while (s.phase === 'turn' && s.turn === seat) {
    if (race.die === null) roll(s, race, seat, events);
    const [front] = raceMoves(race, seat).sort((one, other) => stepsOf(other) - stepsOf(one));
    if (front) movePawn(s, race, seat, front.pawn, events);
    else if (race.die !== null) {
      // A match saved under older rules can hold a die that no longer moves anything.
      clearRoll(race);
      s.turn = next(s, seat);
    }
  }
  return null;
}

// The most pawns at home win, then the fewest steps left.
function finishRace(s: GameState, race: Race, events: GameEvent[]): void {
  endForLowest(s, (seat) => raceOrder(race, seat), events);
}

function dealOf(s: GameState, market: Market, seat: Seat, events: GameEvent[]): Deal {
  const rivals = playing(s).filter((other) => other !== seat);
  return { market, seat, rivals, rngState: s.rngState, events };
}

function decideTrading(s: GameState, seat: Seat, action: Action, events: GameEvent[]): Outcome {
  const { market } = s;
  if (!market) return 'illegal_action';
  // An offer is answered by someone else than the player whose turn it is.
  const player = market.offer?.from ?? seat;
  const next = trade(dealOf(s, market, seat, events), s.phase, action);
  if (next === 'illegal_action') return next;
  if (market.fallen.some((one) => one.seat === player)) return dropOut(s, market, player, events);
  goOn(s, market, player, next);
  return null;
}

// Bankrupt: the others play on, until only one is left, or one team.
function dropOut(s: GameState, market: Market, seat: Seat, events: GameEvent[]): Outcome {
  s.out[seat] = true;
  const [survivor, ...others] = playing(s);
  if (survivor !== undefined && others.every((player) => sameTeam(s, survivor, player))) {
    return endMatch(s, survivor, events);
  }
  passMarket(s, market, seat);
  return null;
}

// Waits for the next decision in the turn of `player`, or ends it with null. Players can leave
// during a pause, and then this is where the match picks up after it.
function goOn(s: GameState, market: Market, player: Seat, phase: Phase | null): void {
  if (phase === null) return passMarket(s, market, player);
  const asked = market.offer && market.properties[market.offer.take]?.owner;
  s.turn = asked ?? player;
  if (s.phase === 'paused') s.pausedFrom = phase;
  else s.phase = phase;
}

// Everyone gets the same number of turns: a lap is over when the turn order starts again.
function passMarket(s: GameState, market: Market, player: Seat): void {
  clearTurn(market);
  const turn = next(s, player);
  const lapOver = market.seats.indexOf(turn) < market.seats.indexOf(player);
  s.turn = turn;
  backToTurn(s);
  if (lapOver) market.lap += 1;
}

// The server takes the whole turn: it rolls, buys and builds nothing, and pays in full, with help
// of the bank if need be.
function timeoutTrading(s: GameState, market: Market, seat: Seat, events: GameEvent[]): Outcome {
  while (inPlay(s.phase) && s.turn === seat) {
    const outcome = decideTrading(s, seat, idleMove(market, s.phase, seat), events);
    if (outcome) return outcome;
  }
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
  // The jury ran out of time, not the player on turn.
  if (s.phase === 'judging') {
    judge(s, true, events);
    return null;
  }
  // An offer comes uninvited, so leaving it unanswered is not held against anyone.
  if (s.market && s.phase === 'offer') {
    return decideTrading(s, seat, idleMove(s.market, s.phase, seat), events);
  }
  s.timeouts[seat] = (s.timeouts[seat] ?? 0) + 1;
  if ((s.timeouts[seat] ?? 0) >= 3) return removePlayer(s, seat, events);
  if (isCounting(s.rules)) return timeoutCounting(s, seat, events);
  if (isRefusing(s.rules)) return timeoutRefusing(s, seat, events);
  if (s.race) return timeoutRacing(s, s.race, seat, events);
  if (s.market) return timeoutTrading(s, s.market, seat, events);
  if (s.phase === 'drawn') return keep(s, seat, events);
  if (s.phase === 'respond') return accept(s, seat, events);
  if (s.phase === 'dared') return answerDare(s, seat, false, events);
  if (s.phase === 'reward') return endDare(s, seat, events);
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
function takeCard(s: GameState, events: GameEvent[]): Card | undefined {
  if (s.drawPile.length === 0 && s.discard.length > 1) {
    s.drawPile = s.discard.splice(0, s.discard.length - 1);
    shuffle(s.rngState, s.drawPile);
    events.push({ type: 'reshuffled' });
  }
  return s.drawPile.pop();
}

function drawOne(s: GameState, seat: Seat, events: GameEvent[]): Card | undefined {
  const card = takeCard(s, events);
  const hand = s.hands[seat];
  if (!card || !hand) return undefined;
  hand.push(card);
  if (hand.length > 1) s.called[seat] = false;
  return card;
}

// What the others still hold; in Siji Nolak, how much fuller they are than the winner; in Siji-do,
// the steps they still had to go; in Siji Juragan, how much poorer they are.
function pointsWon(s: GameState, winner: Seat): number {
  const losers = seatsOf(s).filter((seat) => !sameTeam(s, winner, seat));
  if (isRefusing(s.rules)) {
    const full = (seat: Seat) => fullness(s.taken[seat] ?? [], s.tea[seat] ?? 0);
    return losers
      .filter((seat) => !s.out[seat])
      .reduce<number>((sum, seat) => sum + full(seat) - full(winner), 0);
  }
  const { race, market } = s;
  if (market) {
    return losers
      .filter((seat) => !s.out[seat])
      .reduce<number>((sum, seat) => sum + worthOf(market, winner) - worthOf(market, seat), 0);
  }
  if (race) return losers.reduce<number>((sum, seat) => sum + stepsLeft(race, seat), 0);
  return losers
    .flatMap((seat) => s.hands[seat] ?? [])
    .reduce((sum, card) => sum + cardPoints(card), 0);
}

function endRound(s: GameState, winner: Seat, events: GameEvent[]): void {
  const won = (seat: number) => sameTeam(s, winner, seat as Seat);
  const points = pointsWon(s, winner);
  const gained = { one: 0, bestOf3: 1, points }[s.rules.match];
  s.scores = s.scores.map((score, seat) => (won(seat) ? score + gained : score));
  s.winner = winner;
  s.pending = null;
  s.dare = null;
  s.catchable = null;
  s.drawnCardId = null;
  s.owed = 0;
  s.drew = false;
  s.forced = false;
  if (s.race) clearRoll(s.race);
  if (s.market) clearTurn(s.market);
  s.pausedFrom = null;
  s.phase = 'roundOver';
  events.push({ type: 'roundOver', winner, points });
  if ((s.scores[winner] ?? 0) >= matchTarget(s.rules)) endMatch(s, winner, events);
}

function endMatch(s: GameState, winner: Seat, events: GameEvent[]): Outcome {
  s.phase = 'matchOver';
  s.pausedFrom = null;
  s.winner = winner;
  s.pending = null;
  s.dare = null;
  s.catchable = null;
  s.drawnCardId = null;
  s.owed = 0;
  s.drew = false;
  s.forced = false;
  if (s.race) clearRoll(s.race);
  if (s.market) clearTurn(s.market);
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

function start(
  s: GameState,
  { seats, judge = null }: { seats: Seat[]; judge?: Judge | null },
  events: GameEvent[],
): Outcome {
  if (s.phase !== 'lobby' && s.phase !== 'matchOver') return 'illegal_action';
  const valid = seats.every(
    (seat, index) => seat < s.hands.length && seats.indexOf(seat) === index,
  );
  if (!valid || seats.length < minPlayers) return 'illegal_action';
  s.judge = judge;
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
  if (seats.length > seatLimit(s.rules)) return 'illegal_action';
  s.out = seatsOf(s).map((seat) => !seats.includes(seat));
  if (lacksJudge(s)) return 'illegal_action';
  s.teams = s.rules.teams ? teamsFor(s.hands.length, seats) : null;
  s.scores = s.scores.map(() => 0);
  s.round = 0;
  s.punishments = null;
  s.timeUp = false;
  useDeck(s);
  return beginRound(s, events);
}

// The rules may have changed since the last match, and with them the cards in the deck.
function useDeck(s: GameState): void {
  s.hands = s.hands.map(() => []);
  s.shelf = [];
  s.discard = [];
  s.plates = [];
  s.taken = s.hands.map(() => []);
  s.aside = [];
  s.race = null;
  s.market = null;
  s.drawPile = deckFor(s.rules);
}

function deckFor(rules: Rules): Card[] {
  if (isCounting(rules)) return buildCountingDeck();
  if (isRefusing(rules)) return buildDishDeck();
  if (isRacing(rules) || isTrading(rules)) return [];
  return buildDeck(hasDares(rules));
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
  const onShelf = s.shelf.flatMap(({ card, matched }) => [card, ...matched]);
  const onPlates = s.plates.map(({ card }) => card);
  const dishes = [...onPlates, ...s.taken.flat(), ...s.aside];
  const cards = [...s.hands.flat(), ...s.drawPile, ...s.discard, ...onShelf, ...dishes];
  shuffle(s.rngState, cards);
  layOut(s, cards, first);
  s.drawPile = cards;
  s.phase = 'turn';
  s.pausedFrom = null;
  s.turn = first;
  s.round += 1;
  s.winner = null;
  s.pending = null;
  s.dare = null;
  s.drawnCardId = null;
  s.catchable = null;
  s.called = s.called.map(() => false);
  s.timeouts = s.timeouts.map(() => 0);
}

// Takes the hands and the open cards off the shuffled cards; the rest is the draw pile. Siji-do and
// Siji Juragan have no cards.
function layOut(s: GameState, cards: Card[], first: Seat): void {
  s.forced = false;
  s.shouted = s.shouted.map(() => false);
  if (isRefusing(s.rules)) {
    s.taken = s.taken.map(() => []);
    s.tea = seatsOf(s).map((seat) => (s.out[seat] ? 0 : startingTea));
    s.aside = cards.splice(-cardsAside(playing(s).length));
    // One tea each makes up for going first.
    s.plates = cards.splice(-plateCount).map((card) => ({ card, tea: 1 }));
    return;
  }
  if (isRacing(s.rules)) {
    s.race = startRace(s.rules.board, orderFrom(s, first), seatsOf(s));
    return;
  }
  if (isTrading(s.rules)) {
    s.market = startMarket(s.rngState, orderFrom(s, first), seatsOf(s));
    return;
  }
  s.hands = seatsOf(s).map((seat) => (s.out[seat] ? [] : cards.splice(-s.rules.handSize)));
  if (isCounting(s.rules)) {
    s.shelf = cards.splice(-shelfSize).map((card) => ({ card, matched: [] }));
    s.discard = [];
    return;
  }
  openDiscard(s, cards);
}

// The players in turn order, `first` in front.
function orderFrom(s: GameState, first: Seat): Seat[] {
  const players = playing(s);
  const from = players.indexOf(first);
  return [...players.slice(from), ...players.slice(0, from)];
}

// Redraws the opening card until it is a number; others go back and are reshuffled.
function openDiscard(s: GameState, cards: Card[]): void {
  let top = cards.pop();
  while (top && top.face.kind !== 'number') {
    cards.push(top);
    shuffle(s.rngState, cards);
    top = cards.pop();
  }
  if (!top?.color) throw new Error('The deck has no number cards');
  s.discard = [top];
  s.activeColor = top.color;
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
  // A juror may have left during the pause.
  checkJury(s, events);
  return null;
}

// Seat `seat` left, or is treated as having left.
function forfeit(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  if (s.phase === 'lobby' || s.phase === 'matchOver' || s.out[seat] !== false) {
    return 'illegal_action';
  }
  return removePlayer(s, seat, events);
}

// With one player or one team left after this, they win the match. Otherwise the player is
// out: their cards go back into the draw pile and the others play on. A penalty waiting for
// them lapses. In Siji Nolak the deck sets the length of the round, so there the cards go aside,
// and a "Siji!" aimed at them hits the next player.
function removePlayer(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  const { market } = s;
  const others = playing(s).filter((player) => player !== seat);
  const [survivor] = others;
  if (survivor !== undefined && others.every((player) => sameTeam(s, survivor, player))) {
    if (market) fall(market, seat, true);
    return endMatch(s, survivor, events);
  }
  const phase = s.phase === 'paused' ? s.pausedFrom : s.phase;
  const owed = market !== null && phase !== null && isOwed(market, phase, s.turn, seat);
  if (market) leaveMarket(dealOf(s, market, seat, events), s.turn === seat ? phase : null);
  s.out[seat] = true;
  s.drawPile.push(...(s.hands[seat] ?? []));
  shuffle(s.rngState, s.drawPile);
  s.hands[seat] = [];
  s.aside.push(...(s.taken[seat] ?? []));
  s.taken[seat] = [];
  s.tea[seat] = 0;
  s.race?.pawns.splice(seat, 1, []);
  s.called[seat] = false;
  s.timeouts[seat] = 0;
  if (s.catchable === seat) s.catchable = null;
  if (s.pending?.from === seat) s.pending.canChallenge = false;
  events.push({ type: 'removed', seat });

  if (!phase || !inPlay(phase)) return null;
  if (market) {
    const player = market.offer?.from ?? s.turn;
    if (s.turn === seat || player === seat) passMarket(s, market, player);
    else if (owed) goOn(s, market, player, dropDebt(dealOf(s, market, player, events), phase));
    return null;
  }
  if (s.turn !== seat) {
    checkJury(s, events);
    return null;
  }
  s.pending = null;
  s.drawnCardId = null;
  if (isCounting(s.rules)) {
    tidyShelf(s, events);
    s.owed = 0;
    s.drew = false;
  }
  if (s.race) clearRoll(s.race);
  s.turn = next(s, seat);
  backToTurn(s);
  return null;
}

function backToTurn(s: GameState): void {
  s.dare = null;
  if (s.phase === 'paused') s.pausedFrom = 'turn';
  else s.phase = 'turn';
}
