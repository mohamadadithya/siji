import { expect } from 'vitest';
import { apply, buildDeck } from '../src/index';
import type { Action, Card, Color, GameState, Result, Rules, Seat } from '../src/index';

const deck = new Map(buildDeck().map((card) => [card.id, card]));

export function card(id: string): Card {
  const found = deck.get(id);
  if (!found) throw new Error(`Card ${id} is not in the deck`);
  return found;
}

const cards = (ids: string[]) => ids.map(card);

type Setup = {
  hands: [string[], string[]];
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
    rules: {
      match: 'one',
      stack: false,
      challenge: false,
      drawUntil: false,
      timer: 0,
      ...setup.rules,
    },
    phase: 'turn',
    pausedFrom: null,
    turn: setup.turn ?? 0,
    activeColor,
    hands: [cards(setup.hands[0]), cards(setup.hands[1])],
    drawPile: cards(setup.drawPile ?? []).reverse(),
    discard: [...cards(setup.discardBelow ?? []), top],
    drawnCardId: null,
    pending: null,
    catchable: null,
    called: [false, false],
    timeouts: [0, 0],
    scores: [0, 0],
    round: 1,
    winner: null,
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

export const ids = (hand: Card[]) => hand.map((c) => c.id);
