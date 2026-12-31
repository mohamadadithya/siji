import type { Card, Plate, Rules } from './types';

// Siji Nolak: take one of two plates, or pay a tea to refuse. The least full player wins.

export const plateCount = 2;
export const startingTea = 7;
// Left out of every round unseen. With 4 cards aside, two players do best by taking whatever is
// cheap; with 24 aside the choice stays hard (simulated, see docs/rencana-fitur.md).
export const cardsAside = (players: number) => (players === 2 ? 24 : 4);

export const isRefusing = (rules: Rules) => rules.game === 'nolak';

const valueOf = ({ face }: Card) => (face.kind === 'number' ? face.value : 0);

// Consecutive numbers in one color count as the lowest of them.
export function dishPoints(cards: Card[]): number {
  const continues = (card: Card) =>
    cards.some((other) => other.color === card.color && valueOf(other) === valueOf(card) - 1);
  return cards.reduce((sum, card) => sum + (continues(card) ? 0 : valueOf(card)), 0);
}

export const fullness = (cards: Card[], tea: number) => dishPoints(cards) - tea;

// How much fuller this plate makes a player who has these cards; below zero is a gain.
export const effectOf = (cards: Card[], { card, tea }: Plate) =>
  dishPoints([...cards, card]) - dishPoints(cards) - tea;

// Compared from left to right, lower is better: fullness, then fewer cards, then more tea.
export const mealOrder = (cards: Card[], tea: number) => [fullness(cards, tea), cards.length, -tea];
