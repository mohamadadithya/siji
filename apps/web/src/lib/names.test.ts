import { expect, test } from 'vitest';
import { strings } from '../strings';
import { initialOf } from './names';

test('a player shows by their initial, or by their number without a name of their own', () => {
  expect(initialOf('adit')).toBe('A');
  expect(initialOf(strings.setup.player(1))).toBe('1');
  expect(initialOf(strings.setup.player(10))).toBe('10');
  expect(initialOf('Pemain bola')).toBe('P');
  expect(initialOf('')).toBe('');
});
