import { dareChallenges } from '@siji/engine';
import { expect, test } from 'vitest';
import { strings } from './strings';

test.each([
  ['regular', strings.dare.challenges],
  ['adult', strings.adult.challenges],
])('there is a different %s text for every challenge the engine can pick', (_, challenges) => {
  expect(challenges).toHaveLength(dareChallenges);
  expect(new Set(challenges).size).toBe(dareChallenges);
});
