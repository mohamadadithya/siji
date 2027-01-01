import { raceMoves, type Race } from '@siji/engine';
import { expect, test } from 'vitest';
import {
  boardSide,
  countPawns,
  fortsOf,
  onlyMove,
  placeOf,
  ringPlace,
  standsOf,
  tilesOf,
} from './race';

const pawn = (steps: number) => ({ steps });
const race: Race = {
  arm: 3,
  seats: [0, 1],
  pawns: [
    [pawn(17), pawn(17), pawn(-1), pawn(29)],
    [pawn(3), pawn(-1), pawn(-1), pawn(-1)],
  ],
  die: 5,
  sixes: 0,
  shouts: [true, true],
};

test.each([
  [3, 28],
  [4, 36],
  [6, 52],
])('arms of %i cells: a ring of %i, and a lane per player', (arm, ring) => {
  const side = boardSide({ arm });
  for (let cell = 0; cell < ring; cell++) {
    const one = ringPlace({ arm }, cell);
    const next = ringPlace({ arm }, (cell + 1) % ring);
    // Around the inner corners of the cross the path goes diagonally, as on any ludo board.
    expect(Math.abs(one.row - next.row)).toBeLessThanOrEqual(1);
    expect(Math.abs(one.column - next.column)).toBeLessThanOrEqual(1);
  }
  const tiles = tilesOf({ arm });
  expect(new Set(tiles.map(({ key }) => key)).size).toBe(ring + 4 * (arm - 1));
  const inCross = (at: number) => at > arm && at <= arm + 3;
  for (const { place } of tiles) {
    expect(inCross(place.row) !== inCross(place.column)).toBe(true);
    expect(Math.min(place.row, place.column)).toBeGreaterThanOrEqual(1);
    expect(Math.max(place.row, place.column)).toBeLessThanOrEqual(side);
  }
  expect(tiles.filter(({ kind }) => kind === 'start')).toHaveLength(4);
  expect(tiles.filter(({ kind }) => kind === 'star')).toHaveLength(4);
});

test('a pawn goes from its start around to its lane, and off the cells when it is home', () => {
  expect(placeOf(race, 0, -1)).toBeNull();
  expect(placeOf(race, 0, 0)).toEqual({ row: 4, column: 2 });
  expect(placeOf(race, 0, 26)).toEqual({ row: 5, column: 1 });
  expect(placeOf(race, 0, 27)).toEqual({ row: 5, column: 2 });
  expect(placeOf(race, 0, 28)).toEqual({ row: 5, column: 3 });
  expect(placeOf(race, 0, 29)).toBeNull();
  // The second of two players starts on the other side.
  expect(placeOf(race, 1, 0)).toEqual({ row: 6, column: 8 });
});

test('two pawns on an ordinary cell are a fort, on a safe cell there is nothing to show', () => {
  expect(fortsOf(race)).toEqual([{ seat: 0, place: ringPlace(race, 17) }]);
  const onStart = [pawn(0), pawn(0), pawn(5), pawn(-1)];
  expect(fortsOf({ ...race, pawns: [onStart, race.pawns[1] ?? []] })).toEqual([]);
});

test('pawns on one cell share its room, and everyone else stands alone', () => {
  const stands = standsOf(race);
  expect(stands).toHaveLength(8);
  const { row, column } = ringPlace(race, 17);
  const shared = stands.filter(
    ({ y, x }) => Math.abs(x - column + 0.5) < 0.5 && y > row - 1 && y <= row,
  );
  expect(shared.map(({ seat, pawn: index }) => [seat, index])).toEqual([
    [0, 0],
    [0, 1],
    [1, 0],
  ]);
  expect(new Set(stands.map(({ x, y }) => `${x} ${y}`)).size).toBe(8);
  // In the yard at the top left, and at home in the middle.
  const mine = (index: number) => stands.find((one) => one.seat === 0 && one.pawn === index);
  expect(mine(2)?.x).toBeLessThan(3);
  expect(mine(2)?.y).toBeLessThan(3);
  expect(mine(3)?.x).toBeGreaterThan(3);
  expect(mine(3)?.x).toBeLessThan(4.5);
  expect(countPawns(race, 0)).toEqual({ inCart: 1, home: 1 });
});

test('a move is made for the player only when there is nothing to choose', () => {
  const only = (pawns: number[], die = 5) => {
    const state = { ...race, pawns: [pawns.map((steps) => pawn(steps)), [pawn(5)]], die };
    return onlyMove(state, 0, raceMoves(state, 0))?.pawn;
  };
  expect(only([4, 29, 29, 29])).toBe(0);
  expect(only([4, 9, 29, 29])).toBeUndefined();
  // Two pawns on one cell, or in the cart, are the same choice.
  expect(only([4, 4, 29, 29])).toBe(0);
  expect(only([29, -1, -1, -1], 6)).toBe(1);
  // Whoever cannot move does not count.
  expect(only([4, -1, 29, 29])).toBe(0);
});
