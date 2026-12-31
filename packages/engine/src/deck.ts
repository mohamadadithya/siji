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

const actionPoints: Record<ActionKind, number> = {
  skip: 20,
  reverse: 20,
  draw2: 40,
  wild: 50,
  wild4: 60,
  dare: 50,
};

export function cardPoints(card: Card): number {
  if (card.face.kind === 'number') return card.face.value;
  return actionPoints[card.face.kind];
}
