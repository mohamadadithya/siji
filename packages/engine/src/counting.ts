import type { Card, Rules, ShelfCard } from './types';

// Siji Ngitung: cards leave the hand by matching the number of a card on the shelf, one card
// with the same number or two cards that add up to it.

export const shelfSize = 2; // filled up to this many after every turn
export const shelfLimit = 6; // what fits on a phone

// The rule is absent from a room saved before it existed.
export const isCounting = (rules: Rules) => rules.game === 'ngitung';

// The lowest and highest number a card can stand for, with every number in between.
function range({ face }: Card): [low: number, high: number] {
  if (face.kind === 'number') return [face.value, face.value];
  return face.kind === 'any' ? [1, 10] : [2, 2];
}

// Sums of ranges are ranges without gaps.
export function sumRange(cards: Card[]): [low: number, high: number] {
  const ranges = cards.map(range);
  return [
    ranges.reduce((sum, [low]) => sum + low, 0),
    ranges.reduce((sum, [, high]) => sum + high, 0),
  ];
}

export function fits(target: Card, played: Card[]): boolean {
  const [targetLow, targetHigh] = range(target);
  const [low, high] = sumRange(played);
  return low <= targetHigh && high >= targetLow;
}

// A card without a color takes the color of the others.
export const sameColor = (cards: Card[]) =>
  new Set(cards.flatMap(({ color }) => color ?? [])).size <= 1;

export type Match = { targetId: string; cardIds: string[] };

// Every match this hand has for the shelf; the app highlights cards with it.
export function matchesFor(shelf: ShelfCard[], hand: Card[]): Match[] {
  const choices = hand.flatMap((card, index) => [
    [card],
    ...hand.slice(index + 1).map((other) => [card, other]),
  ]);
  return shelf
    .filter(({ matched }) => matched.length === 0)
    .flatMap(({ card: target }) =>
      choices
        .filter((cards) => fits(target, cards))
        .map((cards) => ({ targetId: target.id, cardIds: cards.map(({ id }) => id) })),
    );
}
