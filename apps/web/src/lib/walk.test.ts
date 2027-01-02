import { cellCount, jailCell, type GameEvent, type Race } from '@siji/engine';
import { expect, test } from 'vitest';
import {
  cueOf,
  framesOf,
  kickTime,
  longestWalk,
  marketFrames,
  marketStepTime,
  paydayTime,
  stepTime,
  surpriseTime,
  tumbleTime,
  walkTime,
} from '@siji/protocol/walk';

const pawn = (steps: number) => ({ steps });
const race = (...pawns: Race['pawns']): Race => ({
  arm: 3,
  seats: [0, 1],
  pawns,
  die: null,
  sixes: 0,
  shouts: [true, true],
});
const stepsIn = (frames: ReturnType<typeof framesOf>) =>
  frames.map(({ race: { pawns } }) => pawns.map((one) => one.map(({ steps }) => steps)));

test('a pawn walks a cell at a time, and the one it kicks out leaves last', () => {
  const frames = framesOf(
    race([pawn(3), pawn(-1)], [pawn(8)]),
    race([pawn(6), pawn(-1)], [pawn(-1)]),
  );
  expect(stepsIn(frames)).toEqual([
    [[4, -1], [8]],
    [[5, -1], [8]],
    [[6, -1], [8]],
    [[6, -1], [-1]],
  ]);
  expect(frames.map(({ time }) => time)).toEqual([stepTime, stepTime, stepTime, kickTime]);
  expect(frames[0]?.mover).toEqual({ seat: 0, pawn: 0 });
});

test('steps, a kick and coming home each sound different', () => {
  const kick = framesOf(race([pawn(3)], [pawn(8)]), race([pawn(5)], [pawn(-1)]));
  expect(kick.map(cueOf)).toEqual(['step', 'step', 'kick']);
  const home = framesOf(race([pawn(27)], []), race([pawn(29)], []));
  expect(home.map(cueOf)).toEqual(['step', 'home', null]);
});

test('leaving the cart is one step, and two moves at once go one after the other', () => {
  const frames = framesOf(race([pawn(-1), pawn(2)], []), race([pawn(0), pawn(3)], []));
  expect(stepsIn(frames)).toEqual([
    [[0, 2], []],
    [[0, 3], []],
    [[0, 3], []],
  ]);
});

test('a new round, or a player who left, does not walk', () => {
  const before = race([pawn(29), pawn(4)], [pawn(2)]);
  expect(framesOf(before, race([pawn(0), pawn(-1)], [pawn(3)]))).toHaveLength(1);
  expect(framesOf(before, race([pawn(29), pawn(4)], []))).toHaveLength(1);
  const carts = race([pawn(-1), pawn(-1)], [pawn(-1)]);
  expect(framesOf(before, carts)).toEqual([{ race: carts, time: 0, mover: null }]);
});

test('the walking time of the events is that of the frames', () => {
  expect(
    walkTime([
      { type: 'moved', seat: 0, pawn: 0, from: 3, to: 6, home: false },
      { type: 'kicked', seat: 1, pawn: 0, from: 0 },
    ]),
  ).toBe(3 * stepTime + kickTime);
  expect(walkTime([{ type: 'moved', seat: 0, pawn: 0, from: -1, to: 0, home: false }])).toBe(
    stepTime,
  );
});

test('at the market the dice land, the pawn walks past the gate, and a surprise is read first', () => {
  const events: GameEvent[] = [
    { type: 'rolledDice', seat: 1, dice: [2, 3] },
    { type: 'walked', seat: 1, from: 30, to: 3 },
    { type: 'paid', from: null, to: 1, amount: 15, reason: 'gate' },
    { type: 'paid', from: 1, to: null, amount: 2, reason: 'interest' },
    { type: 'paid', from: 1, to: null, amount: 5, reason: 'repayment' },
    { type: 'surprised', seat: 1, card: 'arrest' },
    { type: 'jailed', seat: 1 },
  ];
  const frames = marketFrames(events);
  expect(frames.map((frame) => ('cell' in frame ? frame.cell : frame.kind))).toEqual([
    'roll',
    31,
    0,
    1,
    2,
    3,
    'payday',
    'surprise',
    jailCell,
  ]);
  expect(frames).toContainEqual(expect.objectContaining({ amount: 15, installment: 7 }));
  expect(walkTime(events)).toBe(
    tumbleTime + 5 * marketStepTime + paydayTime + surpriseTime + kickTime,
  );
});

test('a walk around the whole market goes faster, and nothing else makes the board wait', () => {
  const around: GameEvent = { type: 'walked', seat: 0, from: 3, to: 0 };
  expect(marketFrames([around])).toHaveLength(cellCount - 3);
  expect(walkTime([around])).toBeCloseTo(longestWalk);
  expect(walkTime([{ type: 'bought', seat: 0, property: 1 }])).toBe(0);
});
