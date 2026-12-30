import { punishmentCards } from '@siji/engine';
import { expect, test } from 'vitest';
import { strings } from './strings';

test.each(['honest', 'brave'] as const)('every %s card has its own text', (kind) => {
  const cards = strings.punishment.cards[kind];
  expect(cards).toHaveLength(punishmentCards);
  expect(new Set(cards).size).toBe(punishmentCards);
});
