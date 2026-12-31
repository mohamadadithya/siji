import type { Card, Color } from '@siji/engine';
import { expect, test } from 'vitest';
import { runsOf, signed } from './dishes';

const card = (color: Color, value: number): Card => ({
  id: `${color}-${value}`,
  color,
  face: { kind: 'number', value },
});

test('cards are grouped by color and split where a number is missing', () => {
  const cards = [card('laut', 6), card('koral', 5), card('laut', 4), card('laut', 5)];
  const more = [...cards, card('laut', 9), card('koral', 7)];
  expect(runsOf(more).map((run) => run.map(({ id }) => id))).toEqual([
    ['koral-5'],
    ['koral-7'],
    ['laut-4', 'laut-5', 'laut-6'],
    ['laut-9'],
  ]);
  expect(runsOf([])).toEqual([]);
});

test('an effect always shows its sign', () => {
  expect([4, 0, -2].map(signed)).toEqual(['+4', '0', '-2']);
});
