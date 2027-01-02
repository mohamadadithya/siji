import { expect, test } from 'vitest';
import { casual, playMarket, type Habits } from './traders';

// Siji Juragan: how often one of seats 1 and 2 wins at a table of four.
function pairWins(helper: Partial<Habits>, matches: number): number {
  const habits = [casual, { ...casual, ...helper }, casual, casual];
  let wins = 0;
  for (let seed = 0; seed < matches; seed++) {
    const { winner } = playMarket(habits, seed);
    if (winner === 1 || winner === 2) wins += 1;
  }
  return wins / matches;
}

// Measured at 6% with 15,000 matches. Above 10% the rules have to be looked at again, see
// docs/rencana-fitur.md.
test('two friends win at most 10% more often than two strangers who play as well', () => {
  const eager = { buys: 1, builds: 1 };
  const strangers = pairWins(eager, 4_000);
  const friends = pairWins({ ...eager, friend: 2, feeds: true }, 4_000);
  expect(friends / strangers).toBeLessThan(1.1);
}, 300_000);

test('walking out once a friend is in front does not help the two', () => {
  expect(pairWins({ friend: 2, leaves: true }, 2_000)).toBeLessThan(0.5);
}, 300_000);
