import { punishmentCards } from '@siji/engine';
import { expect, test } from 'vitest';
import { strings } from './strings';

test.each([
  ['honest', strings.punishment.cards.honest],
  ['brave', strings.punishment.cards.brave],
  ['honest adult', strings.adult.punishments.honest],
  ['brave adult', strings.adult.punishments.brave],
])('every %s card has its own text', (_, cards) => {
  expect(cards).toHaveLength(punishmentCards);
  expect(new Set(cards).size).toBe(punishmentCards);
});
