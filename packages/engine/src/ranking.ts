import { cardPoints } from './deck';
import { raceOrder } from './racing';
import { isRefusing, mealOrder } from './refusing';
import { lastedOrder, worthOf } from './trading';
import type { Card, Market, Race, Rules, Seat } from './types';

export type Rank = { seat: Seat; place: number; pointsLeft: number };

// Compares two lists from left to right; the lower one is better.
export const compare = (one: number[], other: number[]) =>
  one.map((value, index) => value - (other[index] ?? 0)).find((difference) => difference !== 0) ??
  0;

type End = {
  rules?: Rules;
  taken?: Card[][];
  tea?: number[];
  race?: Race | null;
  market?: Market | null;
  hands: Card[][];
  scores: number[];
  out: boolean[];
  winner: Seat | null;
};

// How far a player is from winning the round; the first number is the one to show.
function leftOf(end: End, seat: Seat): number[] {
  if (end.market) return [-worthOf(end.market, seat)];
  if (end.race) return raceOrder(end.race, seat);
  if (end.rules && isRefusing(end.rules)) {
    return mealOrder(end.taken?.[seat] ?? [], end.tea?.[seat] ?? 0);
  }
  return [(end.hands[seat] ?? []).reduce((sum, card) => sum + cardPoints(card), 0)];
}

// Everyone's place once a match is over, best first: the winner, then by match score (always 0
// in a match of one round), then by the fewest points left in hand, in Siji Nolak by who is the
// least full, in Siji-do by the fewest pawns still to get home, or in Siji Juragan by who lasted
// longest (`pointsLeft` is then their wealth, below zero). Players who are out come last.
// A tie shares the place, and the places it takes up are skipped: 1, 2, 2, 4.
export function rankingOf(end: End): Rank[] {
  const standing = end.hands.map((_, seat) => {
    const left = leftOf(end, seat as Seat);
    // Compared from left to right; lower is better.
    const order = [
      seat === end.winner ? 0 : 1,
      end.out[seat] ? 1 : 0,
      -(end.scores[seat] ?? 0),
      end.market ? lastedOrder(end.market, seat as Seat) : 0,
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
