import { dareChallenges } from '@siji/engine';
import { expect, test } from 'vitest';
import { strings } from './strings';

test('there is a different text for every challenge the engine can pick', () => {
  const { challenges } = strings.dare;
  expect(challenges).toHaveLength(dareChallenges);
  expect(new Set(challenges).size).toBe(dareChallenges);
});
