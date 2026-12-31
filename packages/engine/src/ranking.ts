import { cardPoints } from './deck';
import { isRefusing, mealOrder } from './refusing';
import type { Card, Rules, Seat } from './types';

export type Rank = { seat: Seat; place: number; pointsLeft: number };

// Compares two lists from left to right; the lower one is better.
export const compare = (one: number[], other: number[]) =>
  one.map((value, index) => value - (other[index] ?? 0)).find((difference) => difference !== 0) ??
  0;

// Everyone's place once a match is over, best first: the winner, then by match score (always 0
// in a match of one round), then by the fewest points left in hand, or in Siji Nolak by who is the
// least full. Players who are out come last. A tie shares the place, and the places it takes up are skipped: 1, 2, 2, 4.
export function rankingOf(end: {
  rules?: Rules;
  taken?: Card[][];
  tea?: number[];
  hands: Card[][];
  scores: number[];
  out: boolean[];
  winner: Seat | null;
}): Rank[] {
  const standing = end.hands.map((hand, seat) => {
    const left =
      end.rules && isRefusing(end.rules)
        ? mealOrder(end.taken?.[seat] ?? [], end.tea?.[seat] ?? 0)
        : [hand.reduce((sum, card) => sum + cardPoints(card), 0)];
    // Compared from left to right; lower is better.
    const order = [
      seat === end.winner ? 0 : 1,
      end.out[seat] ? 1 : 0,
      -(end.scores[seat] ?? 0),
      ...left,
    ];
    return { seat: seat as Seat, pointsLeft: left[0] ?? 0, order };
  });
  return standing
    .sort((one, other) => compare(one.order, other.order))
    .map(({ seat, pointsLeft, order }) => ({
      seat,
      pointsLeft,
      place: 1 + standing.filter((other) => compare(other.order, order) < 0).length,
    }));
}
