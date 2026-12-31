import type { Card } from '@siji/engine';
import { expect, test } from 'vitest';
import { shelfLayout, sumText } from './counting';

const number = (value: number): Card => ({
  id: `laut-${value}`,
  color: 'laut',
  face: { kind: 'number', value },
});
const two: Card = { id: 'two', color: null, face: { kind: 'two' } };
const any: Card = { id: 'any', color: 'plum', face: { kind: 'any' } };

test('the chosen cards show what they come to', () => {
  expect(sumText([number(7)])).toBe('Angka 7');
  expect(sumText([any])).toBe('Bebas');
  expect(sumText([number(4), number(3)])).toBe('4 + 3 = 7');
  expect(sumText([two, number(6)])).toBe('2 + 6 = 8');
  expect(sumText([any, number(3)])).toBe('Bebas + 3 = 4 sampai 10');
});

test('the shelf takes the rows that show its cards largest', () => {
  expect(shelfLayout(2, 310, 300)).toEqual(shelfLayout(3, 310, 300));
  expect(shelfLayout(3, 310, 300)).toEqual({ columns: 3, card: 87 });
  expect(shelfLayout(4, 310, 230).columns).toBe(3);
  // The least a short phone leaves: every card still takes 44 px, with its border.
  const low = shelfLayout(6, 306, 90);
  expect(low.columns).toBe(6);
  expect(low.card + 6).toBeGreaterThanOrEqual(44);
});
