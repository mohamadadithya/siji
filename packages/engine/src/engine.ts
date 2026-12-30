import { buildDeck, cardPoints } from './deck';
import { canPlay, canStack, type Table } from './legal';
import { randomInt, shuffle } from './rng';
import type {
  Action,
  Card,
  Color,
  ErrorCode,
  GameEvent,
  GameState,
  Pending,
  Result,
  Rules,
  Seat,
} from './types';

// 'ignored': a legal action that changes nothing, such as "Siji!" with three cards.
type Outcome = ErrorCode | 'ignored' | null;

const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);
const hitAmount = { draw2: 2, wild4: 4 } as const;

export const defaultRules: Rules = {
  match: 'one',
  pointsTarget: 500,
  handSize: 7,
  stack: false,
  wild4OnDraw2: false,
  challenge: false,
  drawUntil: false,
  callPenalty: 2,
  sevenZero: false,
  timer: 0,
};

function matchTarget(rules: Rules): number {
  if (rules.match === 'points') return rules.pointsTarget;
  if (rules.match === 'bestOf3') return 2;
  return 0;
}

export function createGame(rules: Rules, rngState: number[]): GameState {
  const valid = rngState.every((n) => Number.isInteger(n) && n >= 0 && n <= 0xffffffff);
  if (rngState.length !== 4 || !valid) throw new Error('rngState must contain four uint32 numbers');
  return {
    rev: 0,
    rules,
    phase: 'lobby',
    pausedFrom: null,
    turn: 0,
    activeColor: 'koral',
    hands: [[], []],
    drawPile: buildDeck(),
    discard: [],
    drawnCardId: null,
    pending: null,
    catchable: null,
    called: [false, false],
    timeouts: [0, 0],
    scores: [0, 0],
    round: 0,
    winner: null,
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
  // This copy may be mutated directly; if the action is rejected, the copy is discarded.
  const s = copy(state);
  const events: GameEvent[] = [];
  const outcome = step(s, seat, action, events);
  if (outcome === 'ignored') return { ok: true, state, events: [] };
  if (outcome) return { ok: false, code: outcome };
  s.rev = state.rev + 1;
  return { ok: true, state: s, events };
}

function copy(state: GameState): GameState {
  return {
    ...state,
    hands: [[...state.hands[0]], [...state.hands[1]]],
    drawPile: [...state.drawPile],
    discard: [...state.discard],
    pending: state.pending && { ...state.pending },
    called: [state.called[0], state.called[1]],
    timeouts: [state.timeouts[0], state.timeouts[1]],
    scores: [state.scores[0], state.scores[1]],
    rngState: [...state.rngState],
  };
}

function step(s: GameState, seat: Seat, action: Action, events: GameEvent[]): Outcome {
  switch (action.type) {
    case 'nextRound':
      return nextRound(s, events);
    case 'pause':
      return pause(s, events);
    case 'resume':
      return resume(s, events);
    case 'forfeit':
      return forfeit(s, seat, events);
  }
  if (s.phase !== 'turn' && s.phase !== 'drawn' && s.phase !== 'respond') return 'illegal_action';
  if (action.type === 'call') return call(s, seat, events);
  if (action.type === 'catch') return catchOpponent(s, seat, events);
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
      return play(s, seat, action.cardId, action.color, events);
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
  cardId: string,
  color: Color | undefined,
  events: GameEvent[],
): Outcome {
  const hand = s.hands[seat];
  const card = hand.find((c) => c.id === cardId);
  if (!card) return 'illegal_card';
  if (s.phase === 'drawn' && cardId !== s.drawnCardId) return 'illegal_card';
  const table = tableOf(s, seat);
  const allowed =
    s.phase === 'respond'
      ? canStack(table, s.pending?.kind, s.hands[other(seat)].length, card)
      : canPlay(table, card);
  if (!allowed) return 'illegal_card';
  const activeColor = card.color ?? color;
  if (!activeColor) return 'illegal_action';

  const bluff = card.face.kind === 'wild4' && hand.some((c) => c.color === s.activeColor);
  hand.splice(hand.indexOf(card), 1);
  s.discard.push(card);
  s.activeColor = activeColor;
  s.drawnCardId = null;
  events.push({ type: 'played', seat, card, color: activeColor });
  if (hand.length === 1 && !s.called[seat]) s.catchable = seat;

  if (s.pending) return stack(s, seat, card, events);
  const kind = card.face.kind;
  if (kind === 'draw2' || kind === 'wild4') return hit(s, seat, kind, bluff, events);
  s.phase = 'turn';
  s.turn = kind === 'skip' || kind === 'reverse' ? seat : other(seat);
  if (hand.length === 0) endRound(s, seat, events);
  else if (s.rules.sevenZero && card.face.kind === 'number') swapHands(s, card.face.value, events);
  return null;
}

// With two players, a 7 (swap with another player) and a 0 (every hand moves along) both
// swap the two hands. The Siji mark moves with its hand, and the swap itself is never caught.
function swapHands(s: GameState, value: number, events: GameEvent[]): void {
  if (value !== 7 && value !== 0) return;
  s.hands = [s.hands[1], s.hands[0]];
  s.called = [s.called[1], s.called[0]];
  s.catchable = null;
  events.push({ type: 'swapped', seats: [0, 1] });
}

function tableOf(s: GameState, seat: Seat): Table {
  return {
    rules: s.rules,
    activeColor: s.activeColor,
    top: s.discard.at(-1) ?? null,
    hand: s.hands[seat],
  };
}

function hit(
  s: GameState,
  seat: Seat,
  kind: Pending['kind'],
  bluff: boolean,
  events: GameEvent[],
): Outcome {
  const lastCard = s.hands[seat].length === 0;
  const canChallenge = kind === 'wild4' && s.rules.challenge;
  if (canChallenge || (s.rules.stack && !lastCard)) {
    s.pending = { kind, total: hitAmount[kind], canChallenge, bluff };
    s.phase = 'respond';
    s.turn = other(seat);
    return null;
  }
  drawCards(s, other(seat), hitAmount[kind], events);
  s.phase = 'turn';
  s.turn = seat;
  if (lastCard) endRound(s, seat, events);
  return null;
}

function stack(s: GameState, seat: Seat, card: Card, events: GameEvent[]): Outcome {
  const pending = s.pending;
  if (!pending || (card.face.kind !== 'draw2' && card.face.kind !== 'wild4')) return 'illegal_card';
  pending.kind = card.face.kind;
  pending.total += hitAmount[card.face.kind];
  pending.canChallenge = false;
  pending.bluff = false;
  if (s.hands[seat].length === 0) {
    drawCards(s, other(seat), pending.total, events);
    endRound(s, seat, events);
    return null;
  }
  s.turn = other(seat);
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
    drawCards(s, other(seat), pending.total, events);
    s.phase = 'turn';
    s.turn = seat;
    return null;
  }
  drawCards(s, seat, pending.total + 2, events);
  return passTurnFrom(s, seat, events);
}

// The turn passes to the opponent; if they have no cards left, the round is over.
function passTurnFrom(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  s.phase = 'turn';
  s.turn = other(seat);
  s.drawnCardId = null;
  if (s.hands[s.turn].length === 0) endRound(s, s.turn, events);
  return null;
}

function draw(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  const table = tableOf(s, seat);
  const untilPlayable = s.rules.drawUntil && !table.hand.some((c) => canPlay(table, c));
  let count = 0;
  let last: Card | undefined;
  do {
    last = drawOne(s, seat, events);
    if (last) count++;
  } while (untilPlayable && last && !canPlay(table, last));
  events.push({ type: 'drew', seat, count });

  if (last && canPlay(table, last)) {
    s.phase = 'drawn';
    s.drawnCardId = last.id;
    return null;
  }
  return passTurnFrom(s, seat, events);
}

function keep(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  events.push({ type: 'kept', seat });
  return passTurnFrom(s, seat, events);
}

function timeout(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  s.timeouts[seat] += 1;
  if (s.timeouts[seat] >= 3) return endMatch(s, other(seat), events);
  if (s.phase === 'drawn') return keep(s, seat, events);
  if (s.phase === 'respond') return accept(s, seat, events);
  drawCards(s, seat, 1, events);
  return passTurnFrom(s, seat, events);
}

function call(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  const late = s.catchable === seat;
  if (!late && (s.called[seat] || s.hands[seat].length > 2)) return 'ignored';
  s.called[seat] = true;
  s.catchable = null;
  events.push({ type: 'called', seat });
  return null;
}

function catchOpponent(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  const opponent = other(seat);
  if (s.catchable !== opponent) return 'illegal_action';
  s.catchable = null;
  events.push({ type: 'caught', seat: opponent });
  drawCards(s, opponent, s.rules.callPenalty, events);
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
  if (!card) return undefined;
  const hand = s.hands[seat];
  hand.push(card);
  if (hand.length > 2) s.called[seat] = false;
  return card;
}

function endRound(s: GameState, winner: Seat, events: GameEvent[]): void {
  const points = s.hands[other(winner)].reduce((sum, card) => sum + cardPoints(card), 0);
  if (s.rules.match === 'points') s.scores[winner] += points;
  if (s.rules.match === 'bestOf3') s.scores[winner] += 1;
  s.winner = winner;
  s.pending = null;
  s.catchable = null;
  s.drawnCardId = null;
  s.phase = 'roundOver';
  events.push({ type: 'roundOver', winner, points });
  if (s.scores[winner] >= matchTarget(s.rules)) endMatch(s, winner, events);
}

function endMatch(s: GameState, winner: Seat, events: GameEvent[]): Outcome {
  s.phase = 'matchOver';
  s.pausedFrom = null;
  s.winner = winner;
  s.pending = null;
  s.catchable = null;
  s.drawnCardId = null;
  events.push({ type: 'matchOver', winner });
  return null;
}

function nextRound(s: GameState, events: GameEvent[]): Outcome {
  if (s.phase !== 'lobby' && s.phase !== 'roundOver' && s.phase !== 'matchOver') {
    return 'illegal_action';
  }
  if (s.phase === 'matchOver') {
    s.scores = [0, 0];
    s.round = 0;
  }
  // First round: random first player. After that, the loser goes first.
  const first: Seat = s.winner === null ? (randomInt(s.rngState, 2) as Seat) : other(s.winner);
  deal(s, first);
  events.push({ type: 'roundStarted', round: s.round, turn: first });
  return null;
}

function deal(s: GameState, first: Seat): void {
  const cards = [...s.hands[0], ...s.hands[1], ...s.drawPile, ...s.discard];
  shuffle(s.rngState, cards);
  s.hands = [cards.splice(-s.rules.handSize), cards.splice(-s.rules.handSize)];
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
  s.called = [false, false];
  s.timeouts = [0, 0];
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

// Seat `seat` left or is treated as having left; the opponent wins the match.
function forfeit(s: GameState, seat: Seat, events: GameEvent[]): Outcome {
  if (s.phase === 'lobby' || s.phase === 'matchOver') return 'illegal_action';
  return endMatch(s, other(seat), events);
}
