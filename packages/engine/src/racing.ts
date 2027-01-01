import type { Board, Race, Rules, Seat } from './types';

// Siji-do: four pawns each go once around the board and up a lane of their own to the middle, one
// roll of the die a turn. Landing on someone else's pawn sends it back to its cart.

export const maxRacers = 4;
export const inCart = -1;
// The only number that takes a pawn out of its cart.
export const leavesWith = 6;
// The third 6 in a row is lost, and the turn with it.
export const mostSixes = 3;
const pawnsEach = 4;
// The board is a cross of four arms, three cells wide and this many cells long.
export const armLengths: Record<Board, number> = { near: 3, middle: 4, far: 6 };
// The arms where the players start, clockwise and in turn order: two sit opposite each other.
const cornersFor: Record<number, number[]> = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };
export const isRacing = (rules: Rules) => rules.game === 'sijido';

// `order`: the players of this round, the first one to go in front. `seats`: the whole table.
export function startRace(board: Board, order: Seat[], seats: Seat[]): Race {
  const pawnsOf = (seat: Seat) =>
    Array.from({ length: order.includes(seat) ? pawnsEach : 0 }, () => ({
      steps: inCart,
    }));
  return {
    arm: armLengths[board],
    seats: order,
    pawns: seats.map(pawnsOf),
    die: null,
    sixes: 0,
    shouts: seats.map(() => true),
  };
}

// A pawn goes around the ring from its start, but turns into its lane one cell before it gets back.
type Track = Pick<Race, 'arm'>;
const startGap = ({ arm }: Track) => 2 * arm + 1;
export const ringLength = (race: Track) => 4 * startGap(race);
export const laneStart = (race: Track) => ringLength(race) - 1;
export const homeSteps = (race: Track) => laneStart(race) + race.arm - 1;

export const isOnRing = (race: Track, steps: number) => steps !== inCart && steps < laneStart(race);

// Cells are numbered clockwise around the ring, from the start of the first arm.
export const cornerOf = ({ seats }: Pick<Race, 'seats'>, seat: Seat) =>
  cornersFor[seats.length]?.[seats.indexOf(seat)] ?? 0;
export const cellOf = (race: Race, seat: Seat, steps: number) =>
  (cornerOf(race, seat) * startGap(race) + steps) % ringLength(race);

// The start and the star of every arm are safe for everyone.
export const isStart = (race: Track, cell: number) => cell % startGap(race) === 0;
export const isStar = (race: Track, cell: number) => cell % startGap(race) === 2 * race.arm - 4;
export const isSafe = (race: Track, cell: number) => isStart(race, cell) || isStar(race, cell);

const pawnsOn = (race: Race, seat: Seat, cell: number) =>
  (race.pawns[seat] ?? []).flatMap(({ steps }, pawn) =>
    isOnRing(race, steps) && cellOf(race, seat, steps) === cell ? [pawn] : [],
  );
// Two pawns of one player on a cell are a fort: others may pass it and stop there, but kick nobody.
export const isFort = (race: Race, seat: Seat, cell: number) =>
  pawnsOn(race, seat, cell).length > 1;

export type PawnRef = { seat: Seat; pawn: number };
export type RaceMove = { pawn: number; to: number; kicks: PawnRef[] };

function kicksAt(race: Race, seat: Seat, to: number): PawnRef[] {
  if (!isOnRing(race, to)) return [];
  const cell = cellOf(race, seat, to);
  if (isSafe(race, cell)) return [];
  return race.seats
    .filter((other) => other !== seat && !isFort(race, other, cell))
    .flatMap((other) => pawnsOn(race, other, cell).map((pawn) => ({ seat: other, pawn })));
}

// What every pawn can do with the die. Getting home takes the exact number. When nothing can move, the roll ends the turn at once.
export function raceMoves(race: Race, seat: Seat): RaceMove[] {
  const home = homeSteps(race);
  const { die } = race;
  if (die === null) return [];
  return (race.pawns[seat] ?? []).flatMap(({ steps }, pawn) => {
    if (steps >= home || (steps === inCart && die !== leavesWith)) return [];
    const to = steps === inCart ? 0 : steps + die;
    if (to > home) return [];
    return [{ pawn, to, kicks: kicksAt(race, seat, to) }];
  });
}

// Moving with a 6, kicking someone out and bringing a pawn home each earn another roll.
export const earnsRoll = (race: Race, { to, kicks }: RaceMove) =>
  race.die === leavesWith || kicks.length > 0 || to === homeSteps(race);

// "Siji!" turns the die into a 1, unless that would leave the player without a move.
export const canMakeOne = (race: Race, seat: Seat) =>
  race.die !== null &&
  race.die !== 1 &&
  (race.shouts[seat] ?? false) &&
  raceMoves({ ...race, die: 1 }, seat).length > 0;

export const copyRace = (race: Race): Race => ({
  arm: race.arm,
  seats: [...race.seats],
  pawns: race.pawns.map((pawns) => pawns.map((pawn) => ({ ...pawn }))),
  die: race.die,
  sixes: race.sixes ?? 0, // absent from a match saved before the rule existed
  shouts: [...race.shouts],
});

export function clearRoll(race: Race): void {
  race.die = null;
  race.sixes = 0;
}

// Changes the race it gets: the pawn moves, the die is used, and pawns it lands on go back.
export function moveInRace(race: Race, seat: Seat, { pawn, to, kicks }: RaceMove): void {
  const moving = race.pawns[seat]?.[pawn];
  if (moving) moving.steps = to;
  race.die = null;
  for (const kicked of kicks) {
    race.pawns[kicked.seat]?.splice(kicked.pawn, 1, { steps: inCart });
    race.shouts[kicked.seat] = true;
  }
}

export const pawnsLeft = (race: Race, seat: Seat) =>
  (race.pawns[seat] ?? []).filter(({ steps }) => steps < homeSteps(race)).length;

export const stepsLeft = (race: Race, seat: Seat) =>
  (race.pawns[seat] ?? []).reduce(
    (sum, { steps }) => sum + homeSteps(race) - Math.max(steps, 0),
    0,
  );

// Compared from left to right, lower is better.
export const raceOrder = (race: Race, seat: Seat) => [pawnsLeft(race, seat), stepsLeft(race, seat)];
