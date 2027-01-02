import { expect } from 'vitest';
import { apply, buildCountingDeck, buildDeck, defaultRules } from '../src/index';
import type { Action, Card, Color, GameState, Result, Rules, Seat } from '../src/index';

const deck = new Map([...buildDeck(true), ...buildCountingDeck()].map((card) => [card.id, card]));

export function card(id: string): Card {
  const found = deck.get(id);
  if (!found) throw new Error(`Card ${id} is not in the deck`);
  return found;
}

const cards = (ids: string[]) => ids.map(card);

type Setup = {
  hands: string[][]; // one hand per seat, two to ten
  out?: boolean[];
  teams?: number[];
  direction?: 1 | -1;
  top: string;
  drawPile?: string[]; // index 0 is drawn first
  discardBelow?: string[];
  activeColor?: Color;
  rules?: Partial<Rules>;
  turn?: Seat;
};

// A hand-built table for one scenario. It need not hold 108 cards.
export function table(setup: Setup): GameState {
  const top = card(setup.top);
  const activeColor = setup.activeColor ?? top.color;
  if (!activeColor) throw new Error('A wild top card needs activeColor');
  return {
    rev: 1,
    rules: { ...defaultRules, ...setup.rules },
    phase: 'turn',
    pausedFrom: null,
    turn: setup.turn ?? 0,
    direction: setup.direction ?? 1,
    activeColor,
    hands: setup.hands.map(cards),
    out: setup.out ?? setup.hands.map(() => false),
    teams: setup.teams ?? null,
    drawPile: cards(setup.drawPile ?? []).reverse(),
    discard: [...cards(setup.discardBelow ?? []), top],
    drawnCardId: null,
    pending: null,
    dare: null,
    daresSeen: [],
    judge: null,
    shelf: [],
    owed: 0,
    drew: false,
    plates: [],
    taken: setup.hands.map(() => []),
    tea: setup.hands.map(() => 0),
    shouted: setup.hands.map(() => false),
    forced: false,
    aside: [],
    race: null,
    market: null,
    catchable: null,
    called: setup.hands.map(() => false),
    timeouts: setup.hands.map(() => 0),
    timeUp: false,
    scores: setup.hands.map(() => 0),
    round: 1,
    winner: null,
    punishments: null,
    rngState: [1, 2, 3, 4],
  };
}

export function ok(result: Result): GameState {
  if (!result.ok) expect.fail(`Action rejected: ${result.code}`);
  return result.state;
}

// Runs several actions in order; all must be accepted.
export function play(state: GameState, steps: [Seat, Action][]): GameState {
  return steps.reduce((current, [seat, action]) => ok(apply(current, seat, action)), state);
}

export const ids = (hand: Card[] = []) => hand.map((c) => c.id);
