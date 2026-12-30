import { cardPoints } from './deck';
import type { Card, Seat } from './types';

export type Rank = { seat: Seat; place: number; pointsLeft: number };

// Everyone's place once a match is over, best first: the winner, then by match score (always 0
// in a match of one round), then by the fewest points left in hand. Players who are out come
// last. A tie shares the place, and the places it takes up are skipped: 1, 2, 2, 4.
export function rankingOf(end: {
  hands: Card[][];
  scores: number[];
  out: boolean[];
  winner: Seat | null;
}): Rank[] {
  const standing = end.hands.map((hand, seat) => {
    const pointsLeft = hand.reduce((sum, card) => sum + cardPoints(card), 0);
    // Compared from left to right; lower is better.
    const order = [
      seat === end.winner ? 0 : 1,
      end.out[seat] ? 1 : 0,
      -(end.scores[seat] ?? 0),
      pointsLeft,
    ];
    return { seat: seat as Seat, pointsLeft, order };
  });
  const compare = (one: number[], other: number[]) =>
    one.map((value, index) => value - (other[index] ?? 0)).find((difference) => difference !== 0) ??
    0;
  return standing
    .sort((one, other) => compare(one.order, other.order))
    .map(({ seat, pointsLeft, order }) => ({
      seat,
      pointsLeft,
      place: 1 + standing.filter((other) => compare(other.order, order) < 0).length,
    }));
}
