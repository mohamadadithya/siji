import { describe, expect, test } from 'vitest';
import { rankingOf } from '../src/index';
import { card } from './helpers';

const finished = (setup: {
  hands: string[][];
  scores?: number[];
  out?: boolean[];
  winner?: 0 | 1 | 2 | 3;
}) =>
  rankingOf({
    hands: setup.hands.map((hand) => hand.map(card)),
    scores: setup.scores ?? setup.hands.map(() => 0),
    out: setup.out ?? setup.hands.map(() => false),
    winner: setup.winner ?? 0,
  }).map(({ seat, place }) => [seat, place]);

describe('final ranking', () => {
  test('one round: the winner first, then the fewest points left in hand', () => {
    const hands = [['wild-a'], ['laut-5-a', 'koral-4-a'], [], ['plum-skip-a']];
    expect(finished({ hands, winner: 2 })).toEqual([
      [2, 1],
      [1, 2],
      [3, 3],
      [0, 4],
    ]);
  });

  test('several rounds: by match score, then by the cards left in the last round', () => {
    const hands = [[], ['laut-9-a'], ['laut-1-a'], ['wild-a']];
    expect(finished({ hands, scores: [210, 40, 40, 90] })).toEqual([
      [0, 1],
      [3, 2],
      [2, 3],
      [1, 4],
    ]);
  });

  test('a full tie shares the place, and the next place is skipped', () => {
    const hands = [[], ['laut-5-a'], ['koral-5-a'], ['laut-9-a']];
    expect(finished({ hands })).toEqual([
      [0, 1],
      [1, 2],
      [2, 2],
      [3, 4],
    ]);
  });

  test('a player who is out comes last, though they hold no cards', () => {
    const hands = [[], [], ['laut-9-a'], ['wild-a']];
    expect(finished({ hands, scores: [2, 1, 0, 0], out: [false, true, false, false] })).toEqual([
      [0, 1],
      [2, 2],
      [3, 3],
      [1, 4],
    ]);
  });
});
