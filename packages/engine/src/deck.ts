import type { ActionKind, Card, Color } from './types';

export const colors: Color[] = ['koral', 'kunyit', 'laut', 'plum'];

// `dares`: with the four WANI! cards.
export function buildDeck(dares = false): Card[] {
  const cards: Card[] = [];
  for (const color of colors) {
    cards.push({ id: `${color}-0-a`, color, face: { kind: 'number', value: 0 } });
    for (const copy of ['a', 'b']) {
      for (let value = 1; value <= 9; value++) {
        cards.push({ id: `${color}-${value}-${copy}`, color, face: { kind: 'number', value } });
      }
      for (const kind of ['skip', 'reverse', 'draw2'] as const) {
        cards.push({ id: `${color}-${kind}-${copy}`, color, face: { kind } });
      }
    }
  }
  for (const copy of ['a', 'b', 'c', 'd']) {
    for (const kind of ['wild', 'wild4'] as const) {
      cards.push({ id: `${kind}-${copy}`, color: null, face: { kind } });
    }
    if (dares) cards.push({ id: `dare-${copy}`, color: null, face: { kind: 'dare' } });
  }
  return cards;
}

// The deck of Siji Ngitung. It has no 2 with a color: the twelve Loro cards are its twos.
export function buildCountingDeck(): Card[] {
  const cards: Card[] = [];
  for (const color of colors) {
    for (const value of [1, 3, 4, 5, 6, 7, 8, 9, 10]) {
      for (const copy of value <= 5 ? ['a', 'b', 'c'] : ['a', 'b']) {
        cards.push({ id: `${color}-${value}-${copy}`, color, face: { kind: 'number', value } });
      }
    }
    for (const copy of ['a', 'b']) {
      cards.push({ id: `${color}-any-${copy}`, color, face: { kind: 'any' } });
    }
  }
  for (const copy of 'abcdefghijkl') {
    cards.push({ id: `two-${copy}`, color: null, face: { kind: 'two' } });
  }
  return cards;
}

// The deck of Siji Nolak: every number once in every color.
export const buildDishDeck = (): Card[] =>
  colors.flatMap((color) =>
    Array.from({ length: 10 }, (_, index) => ({
      id: `${color}-${index + 1}-a`,
      color,
      face: { kind: 'number' as const, value: index + 1 },
    })),
  );

const actionPoints: Record<ActionKind, number> = {
  skip: 20,
  reverse: 20,
  draw2: 40,
  wild: 50,
  wild4: 60,
  dare: 50,
  two: 20,
  any: 40,
};

export function cardPoints(card: Card): number {
  if (card.face.kind === 'number') return card.face.value;
  return actionPoints[card.face.kind];
}
