import { colors, randomInt } from '@siji/engine';
import { describe, expect, test } from 'vitest';
import {
  buildTower,
  defaultFeel,
  drawColor,
  fallsAt,
  freeSlots,
  isSpent,
  placeBlock,
  pullable,
  pullBlock,
  supports,
  type Levels,
  type PathPoint,
} from '../src/index';

const fresh = () => buildTower([1, 2, 3, 4]);
const take = (levels: Levels, level: number, slots: number[]) =>
  levels.map((blocks, index) =>
    index === level ? blocks.filter((block) => !slots.includes(block.slot)) : blocks,
  );
const idAt = (levels: Levels, level: number, slot: number) =>
  levels[level]?.find((block) => block.slot === slot)?.id ?? -1;

// An even pull that takes `duration`, ends `out` units out and strays `side` units.
const pullOver = (duration: number, side = 0, out = 72): PathPoint[] =>
  Array.from({ length: 21 }, (_, step) => {
    const share = step / 20;
    return [duration * share, out * share, side * share];
  });
const calm = pullOver(2_000);

describe('balance', () => {
  test('a new tower has 48 blocks, 12 of each color, and stands in the middle', () => {
    const blocks = fresh().flat();
    expect(blocks).toHaveLength(48);
    for (const color of colors) {
      expect(blocks.filter((block) => block.color === color)).toHaveLength(12);
    }
    for (const { room } of supports(fresh())) expect(room).toBeCloseTo(36);
  });

  test('a level stands on two blocks, or on its middle one', () => {
    expect(fallsAt(take(fresh(), 5, [1]))).toBeNull();
    expect(fallsAt(take(fresh(), 5, [0]))).toBeNull();
    expect(fallsAt(take(fresh(), 5, [0, 2]))).toBeNull();
  });

  test('a level falls over on one side block, or on nothing', () => {
    expect(fallsAt(take(fresh(), 5, [0, 1]))?.level).toBe(6);
    expect(fallsAt(take(fresh(), 5, [0, 1, 2]))).not.toBeNull();
  });
});

describe('pulling', () => {
  test('a calm pull moves nothing', () => {
    const levels = fresh();
    const id = idAt(levels, 5, 1);
    const pulled = pullBlock(levels, id, calm);
    expect(pulled?.held?.id).toBe(id);
    expect(pulled?.sway).toBe(0);
    expect(pulled?.levels).toEqual(take(levels, 5, [1]));
  });

  test('a fast pull drags along what is above, for good, and topples a weak level', () => {
    const levels = take(fresh(), 5, [0]);
    const pulled = pullBlock(levels, idAt(levels, 5, 2), pullOver(250));
    expect(pulled?.levels[6]?.[0]?.y).toBeGreaterThan(levels[6]?.[0]?.y ?? 0);
    expect(pulled?.levels[4]).toEqual(levels[4]);
    expect(pulled && fallsAt(pulled.levels, pulled.sway)).not.toBeNull();
  });

  test('even a violent pull drags the tower no farther than the width of a block', () => {
    const levels = fresh();
    const pulled = pullBlock(levels, idAt(levels, 5, 1), pullOver(1, 500));
    expect(pulled?.levels[6]?.[1]?.x).toBe(24);
    expect(pulled?.levels[6]?.[1]?.y).toBe(24);
  });

  test('a crooked pull moves the tower to that side', () => {
    const levels = fresh();
    const right = pullBlock(levels, idAt(levels, 4, 1), pullOver(2_000, 20));
    const left = pullBlock(levels, idAt(levels, 4, 1), pullOver(2_000, -20));
    expect(right?.levels[5]?.[1]?.y).toBeGreaterThan(0);
    expect(left?.levels[5]?.[1]?.y).toBeLessThan(0);
  });

  test('a block let go halfway slides back, but its pull still counts', () => {
    const levels = fresh();
    const pulled = pullBlock(levels, idAt(levels, 5, 1), pullOver(100, 0, 40));
    expect(pulled?.held).toBeNull();
    expect(pulled?.levels[5]).toEqual(levels[5]);
    expect(pulled?.levels[6]).not.toEqual(levels[6]);
  });

  test('the hand shakes once the steady time is over', () => {
    const levels = fresh();
    const id = idAt(levels, 5, 1);
    expect(pullBlock(levels, id, pullOver(defaultFeel.steadyTime))?.sway).toBe(0);
    expect(pullBlock(levels, id, pullOver(defaultFeel.steadyTime + 1_000))?.sway).toBeGreaterThan(
      0,
    );
  });

  test('the top full level, and the one under an unfinished top, stay put', () => {
    const levels = fresh();
    expect(pullable(levels)).toHaveLength(45);
    const pulled = pullBlock(levels, idAt(levels, 5, 1), calm);
    if (!pulled?.held) throw new Error('the block did not come out');
    const placed = placeBlock(pulled.levels, pulled.held, 0);
    expect(placed).toHaveLength(17);
    expect(freeSlots(placed)).toEqual([1, 2]);
    expect(pullable(placed)).toHaveLength(44);
  });
});

test('the color of a turn is free once none of it can come out', () => {
  // Every level but the top two rests on its middle block alone, so nothing can come out.
  const levels = fresh().map((level, index) =>
    index < 15 ? level.filter((block) => block.slot === 1) : level,
  );
  expect(isSpent(levels)).toBe(true);
  expect(drawColor(levels, [1, 2, 3, 4])).toBeNull();
});

test('calm play on safe blocks ends with every block still there', () => {
  for (let seed = 1; seed <= 15; seed++) {
    const rngState = [seed, 2, 3, 4];
    let levels = buildTower(rngState);
    let turns = 0;
    while (!isSpent(levels)) {
      const choices = pullable(levels, drawColor(levels, rngState)).flatMap((block) => {
        const pulled = pullBlock(levels, block.id, calm);
        return pulled?.held && !fallsAt(pulled.levels) ? [{ ...pulled, held: pulled.held }] : [];
      });
      const choice = choices[randomInt(rngState, choices.length)];
      if (!choice) throw new Error('a drawn color had no block to pull');
      const slot = freeSlots(choice.levels)[0] ?? 0;
      levels = placeBlock(choice.levels, choice.held, slot);
      expect(new Set(levels.flat().map((block) => block.id)).size).toBe(48);
      expect(fallsAt(levels)).toBeNull();
      expect(++turns).toBeLessThan(200);
    }
  }
}, 30_000);
