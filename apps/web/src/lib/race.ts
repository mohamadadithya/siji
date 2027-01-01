import {
  cellOf,
  cornerOf,
  homeSteps,
  inCart,
  isFort,
  isOnRing,
  isSafe,
  isStar,
  isStart,
  laneStart,
  ringLength,
  type Race,
  type RaceMove,
  type Seat,
} from '@siji/engine';

// The board is a cross: four arms of three cells wide, a yard in every corner, and the middle of
// 3 by 3 where the pawns come home. Rows and columns count from 1.
export type Place = { row: number; column: number };
type Board = Pick<Race, 'arm'>;

export const boardSide = ({ arm }: Board) => 2 * arm + 3;
export const keyOf = ({ row, column }: Place) => `${row}-${column}`;

// The other arms are the left one turned a quarter at a time.
function turned(race: Board, { row, column }: Place, quarters: number): Place {
  if (quarters === 0) return { row, column };
  return turned(race, { row: column, column: boardSide(race) + 1 - row }, quarters - 1);
}

// A quarter of the ring: from the start in along the left arm, up the top arm, and across its tip.
function alongQuarter({ arm }: Board, along: number): Place {
  if (along < arm - 1) return { row: arm + 1, column: along + 2 };
  if (along < 2 * arm - 1) return { row: 2 * arm - 1 - along, column: arm + 1 };
  return { row: 1, column: along + 3 - arm };
}

export function ringPlace(race: Board, cell: number): Place {
  const quarter = ringLength(race) / 4;
  return turned(race, alongQuarter(race, cell % quarter), Math.floor(cell / quarter));
}

const lanePlace = (race: Board, corner: number, step: number) =>
  turned(race, { row: race.arm + 2, column: step + 2 }, corner);

// `null` for a pawn in its cart or at home.
export function placeOf(race: Race, seat: Seat, steps: number): Place | null {
  if (steps === inCart || steps >= homeSteps(race)) return null;
  if (isOnRing(race, steps)) return ringPlace(race, cellOf(race, seat, steps));
  return lanePlace(race, cornerOf(race, seat), steps - laneStart(race));
}

// A cell of the board. `corner`: the player whose start or lane it is.
export type Tile = {
  place: Place;
  key: string;
  kind: 'plain' | 'star' | 'start' | 'lane';
  corner: number | null;
};

export function tilesOf(race: Board): Tile[] {
  const ring = Array.from({ length: ringLength(race) }, (_, cell): Tile => {
    const place = ringPlace(race, cell);
    const key = keyOf(place);
    if (isStart(race, cell)) {
      return { place, key, kind: 'start', corner: Math.floor((cell * 4) / ringLength(race)) };
    }
    return { place, key, kind: isStar(race, cell) ? 'star' : 'plain', corner: null };
  });
  const lanes = [0, 1, 2, 3].flatMap((corner) =>
    Array.from({ length: race.arm - 1 }, (_, step): Tile => {
      const place = lanePlace(race, corner, step);
      return { place, key: keyOf(place), kind: 'lane', corner };
    }),
  );
  return [...ring, ...lanes];
}

export const playerAt = (race: Race, corner: number): Seat | undefined =>
  race.seats.find((seat) => cornerOf(race, seat) === corner);

// Where a pawn stands: the middle of its feet and its height, in cells from the top left corner of
// the board.
export type Stand = { seat: Seat; pawn: number; x: number; y: number; size: number };

export function standsOf(race: Race): Stand[] {
  // Everyone in the same cell or triangle, to share its room.
  const together = new Map<string, { seat: Seat; pawn: number; place: Place | null }[]>();
  const stands: Stand[] = [];
  for (const seat of race.seats) {
    for (const [pawn, { steps }] of (race.pawns[seat] ?? []).entries()) {
      if (steps === inCart) {
        stands.push({ seat, pawn, ...inYard(race, cornerOf(race, seat), pawn) });
        continue;
      }
      const place = placeOf(race, seat, steps);
      const key = place ? keyOf(place) : `home ${seat}`;
      together.set(key, [...(together.get(key) ?? []), { seat, pawn, place }]);
    }
  }
  for (const group of together.values()) {
    for (const [index, { seat, pawn, place }] of group.entries()) {
      const spot = place
        ? inCell(place, index, group.length)
        : atHome(race, cornerOf(race, seat), index, group.length);
      stands.push({ seat, pawn, ...spot });
    }
  }
  return stands;
}

// The cells where two pawns of one player cannot be kicked. On a safe cell nobody can be anyway.
export const fortsOf = (race: Race) =>
  race.seats.flatMap((seat) => {
    const cells = (race.pawns[seat] ?? [])
      .filter(({ steps }) => isOnRing(race, steps))
      .map(({ steps }) => cellOf(race, seat, steps));
    return [...new Set(cells)]
      .filter((cell) => !isSafe(race, cell) && isFort(race, seat, cell))
      .map((cell) => ({ seat, place: ringPlace(race, cell) }));
  });

// The spots of a yard, two by two. `yardSpot` is the size of one, for an arm of one cell.
export const yardSpot = 0.32;
function inYard({ arm }: Board, corner: number, pawn: number) {
  const far = arm + 3 + arm / 2;
  const middle = { x: corner === 1 || corner === 2 ? far : arm / 2, y: corner > 1 ? far : arm / 2 };
  const off = arm * yardSpot * 0.58;
  return {
    x: middle.x + (pawn % 2 === 0 ? -off : off),
    y: middle.y + (pawn < 2 ? -off : off) + arm * yardSpot * 0.54,
    size: arm * yardSpot * 1.1,
  };
}

// Alone, a pawn is taller than its cell. Two stand next to each other, more in rows.
function inCell({ row, column }: Place, index: number, count: number) {
  const x = column - 0.5;
  if (count === 1) return { x, y: row, size: 1.32 };
  if (count === 2) return { x: x + (index === 0 ? -0.18 : 0.18), y: row, size: 1.1 };
  const columns = count > 4 ? 3 : 2;
  const size = 1.4 / columns;
  const rowsBelow = Math.ceil(count / columns) - 1 - Math.floor(index / columns);
  return {
    x: column - 1 + ((index % columns) + 0.5) / columns,
    y: row - rowsBelow * size * 0.65,
    size,
  };
}

// Along the outside of the player's triangle in the middle.
function atHome({ arm }: Board, corner: number, index: number, count: number) {
  const along = arm + 1.5 + (index - (count - 1) / 2) * 0.58;
  const size = 0.62;
  const spots = [
    { x: arm + 0.32, y: along + size / 2 },
    { x: along, y: arm + size + 0.08 },
    { x: arm + 2.68, y: along + size / 2 },
    { x: along, y: arm + 2.94 },
  ];
  return { ...(spots[corner] ?? { x: along, y: along }), size };
}

export const countPawns = (race: Race, seat: Seat) => {
  const pawns = race.pawns[seat] ?? [];
  return {
    inCart: pawns.filter(({ steps }) => steps === inCart).length,
    home: pawns.filter(({ steps }) => steps >= homeSteps(race)).length,
  };
};

// The move that is left when there is nothing to choose, so it can be made for the player.
export function onlyMove(race: Race, seat: Seat, moves: RaceMove[]): RaceMove | null {
  const [first] = moves;
  const pawns = race.pawns[seat] ?? [];
  const from = first && pawns[first.pawn];
  if (!from) return null;
  const alike = moves.every(({ pawn }) => {
    return pawns[pawn]?.steps === from.steps;
  });
  return alike ? first : null;
}
