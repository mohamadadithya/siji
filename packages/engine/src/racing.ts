import type { Race, Rules, Seat } from './types';

// Siji-do: four pawns each go once around the ring, two dice a turn. Landing on someone else's
// pawn sends it back to its cart, once per pawn.

export const maxRacers = 4;
export const ringLength = 24; // a pawn with this many steps is home
export const inCart = -1;
const pawnsEach = 4;
// Whoever goes later starts further ahead, in turn order. Without this the first player wins up to
// 1.29 times their fair share (simulated, see docs/rencana-fitur.md).
const headStarts: Record<number, number[]> = { 2: [0, 4], 3: [0, 3, 5], 4: [0, 1, 3, 7] };

export const isRacing = (rules: Rules) => rules.game === 'sijido';

// `order`: the players of this round, the first one to go in front. `seats`: the whole table.
export function startRace(order: Seat[], seats: Seat[]): Race {
  const pawnsOf = (seat: Seat) => {
    const ahead = headStarts[order.length]?.[order.indexOf(seat)];
    if (ahead === undefined) return [];
    return Array.from({ length: pawnsEach }, (_, pawn) => ({
      steps: pawn === 0 ? ahead : inCart,
      covered: false,
    }));
  };
  return { seats: order, pawns: seats.map(pawnsOf), dice: [], shouts: seats.map(() => true) };
}

// The carts are spread evenly over the ring. Their cells are safe for everyone.
const cartGap = ({ seats }: Race) => ringLength / seats.length;
export const cellOf = (race: Race, seat: Seat, steps: number) =>
  (race.seats.indexOf(seat) * cartGap(race) + steps) % ringLength;
export const isSafe = (race: Race, cell: number) => cell % cartGap(race) === 0;

export type PawnRef = { seat: Seat; pawn: number };
export type RaceMove = { pawn: number; die: number; to: number; kicks: PawnRef[] };

const isOnRing = (steps: number) => steps !== inCart && steps < ringLength;

function kicksAt(race: Race, seat: Seat, to: number): PawnRef[] {
  const cell = cellOf(race, seat, to);
  if (!isOnRing(to) || isSafe(race, cell)) return [];
  return race.seats
    .filter((other) => other !== seat)
    .flatMap((other) =>
      (race.pawns[other] ?? []).flatMap(({ steps, covered }, pawn) => {
        const hit = !covered && isOnRing(steps) && cellOf(race, other, steps) === cell;
        return hit ? [{ seat: other, pawn }] : [];
      }),
    );
}

// Every pawn with every die that is left. Never empty between the roll and the last pawn home.
export function raceMoves(race: Race, seat: Seat): RaceMove[] {
  return (race.pawns[seat] ?? []).flatMap(({ steps }, pawn) => {
    if (steps >= ringLength) return [];
    return [...new Set(race.dice)].map((die) => {
      const to = steps === inCart ? 0 : Math.min(steps + die, ringLength);
      return { pawn, die, to, kicks: kicksAt(race, seat, to) };
    });
  });
}

export const pawnsLeft = (race: Race, seat: Seat) =>
  (race.pawns[seat] ?? []).filter(({ steps }) => steps < ringLength).length;

export const stepsLeft = (race: Race, seat: Seat) =>
  (race.pawns[seat] ?? []).reduce((sum, { steps }) => sum + ringLength - Math.max(steps, 0), 0);

// Compared from left to right, lower is better.
export const raceOrder = (race: Race, seat: Seat) => [pawnsLeft(race, seat), stepsLeft(race, seat)];
