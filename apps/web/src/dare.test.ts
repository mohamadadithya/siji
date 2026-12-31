import { crowdChallenges, dareChallenges, duelChallenges } from '@siji/engine';
import { expect, test } from 'vitest';
import { strings } from './strings';

test.each([
  ['regular', strings.dare.challenges],
  ['adult', strings.adult.challenges],
])('there is a different %s text for every challenge the engine can pick', (_, challenges) => {
  const count = dareChallenges + duelChallenges + crowdChallenges;
  expect(challenges).toHaveLength(count);
  expect(new Set(challenges).size).toBe(count);
  // Two players have no jury to speak of.
  expect(challenges.slice(dareChallenges, dareChallenges + duelChallenges).join()).not.toMatch(
    /juri|pemain lain/,
  );
});
