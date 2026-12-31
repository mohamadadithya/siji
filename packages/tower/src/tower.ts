import { colors, shuffle, randomInt, type Color } from '@siji/engine';
import {
  blockLength,
  blocksPerLevel,
  blockWidth,
  fallsAt,
  runsAlongX,
  type Block,
  type Grip,
  type Levels,
  type Slot,
} from './balance';

export const startLevels = 16;
const slots: Slot[] = [0, 1, 2];

// Milliseconds since the pull began, how far the block is out, and how far it strayed sideways.
export type PathPoint = [ms: number, out: number, side: number];

// How forgiving a pull is.
export type Feel = {
  safeSpeed: number; // units per 100 ms, before the grip of the block is taken off
  sidePlay: number; // units a block may stray sideways
  steadyTime: number; // milliseconds before the hand starts to shake
  strength: number; // scales everything a rough pull does
};
export const defaultFeel: Feel = { safeSpeed: 7, sidePlay: 1.5, steadyTime: 2_500, strength: 0.5 };

const slotOffset = (slot: Slot) => (slot - 1) * blockWidth;

// Mutates `rngState`, like the card engine's shuffle.
export function buildTower(rngState: number[]): Levels {
  const count = startLevels * blocksPerLevel;
  const blockColors = Array.from({ length: count }, (_, id) => colors[id % colors.length] as Color);
  shuffle(rngState, blockColors);
  return Array.from({ length: startLevels }, (_, level) =>
    slots.map((slot) => {
      const id = level * blocksPerLevel + slot;
      return {
        id,
        color: blockColors[id] as Color,
        grip: (1 + randomInt(rngState, 3)) as Grip,
        slot,
        x: runsAlongX(level) ? 0 : slotOffset(slot),
        y: runsAlongX(level) ? slotOffset(slot) : 0,
      };
    }),
  );
}

const topIsFull = (levels: Levels) => levels.at(-1)?.length === blocksPerLevel;

// Blocks below the highest full level.
export function pullable(levels: Levels, color: Color | null = null): Block[] {
  const below = levels.slice(0, topIsFull(levels) ? -1 : -2).flat();
  return color === null ? below : below.filter((block) => block.color === color);
}

const without = (levels: Levels, id: number) =>
  levels.map((level) => level.filter((block) => block.id !== id));

const canComeOut = (levels: Levels) => (block: Block) =>
  fallsAt(without(levels, block.id)) === null;

// No block is left that a perfect pull could take.
export const isSpent = (levels: Levels) => !pullable(levels).some(canComeOut(levels));

// The color of a turn, or null for any color when none of that color can come out.
export function drawColor(levels: Levels, rngState: number[]): Color | null {
  const color = colors[randomInt(rngState, colors.length)] as Color;
  return pullable(levels, color).some(canComeOut(levels)) ? color : null;
}

// A pull has at most this many points, 50 ms apart.
export const pathLimit = 100;
const longestPull = 60_000;
const farthestSide = 500;

// Whether a finger could have made this path. It comes from a client, so nothing is trusted.
export function isPath(path: PathPoint[]): boolean {
  if (path.length < 2 || path.length > pathLimit) return false;
  if (path[0]?.some((value) => value !== 0)) return false;
  return path.every(([ms, out, side], index) => {
    const since = path[index - 1]?.[0] ?? 0;
    if (![ms, out, side].every(Number.isFinite)) return false;
    return (
      ms >= since &&
      ms <= longestPull &&
      out >= 0 &&
      out <= blockLength &&
      Math.abs(side) <= farthestSide
    );
  });
}

export type Disturbance = { rough: number; crooked: number; late: number };

export function disturbance(path: PathPoint[], grip: Grip, feel = defaultFeel): Disturbance {
  let rough = 0;
  let farthest = 0;
  path.forEach(([ms, out, side], index) => {
    farthest = Math.max(farthest, Math.abs(side));
    const before = path[index - 1];
    if (!before) return;
    const distance = Math.abs(out - before[1]);
    const speed = (distance / Math.max(1, ms - before[0])) * 100;
    rough += (Math.max(0, speed - (feel.safeSpeed - grip)) * distance) / blockLength;
  });
  return {
    rough,
    crooked: Math.max(0, farthest - feel.sidePlay),
    late: Math.max(0, (path.at(-1)?.[0] ?? 0) - feel.steadyTime) / 1_000,
  };
}

// `held` is null when the block was let go before it was out: it slides back, but what the pull
// did to the tower stays. The sway is over after this pull; the shift is not.
export type Pulled = { levels: Levels; held: Block | null; sway: number };

export function pullBlock(
  levels: Levels,
  id: number,
  path: PathPoint[],
  feel = defaultFeel,
): Pulled | null {
  const from = levels.findIndex((level) => level.some((block) => block.id === id));
  const block = levels[from]?.find((candidate) => candidate.id === id);
  if (!block) return null;
  const { rough, crooked, late } = disturbance(path, block.grip, feel);
  const load = (2 * (levels.length - from)) / levels.length;
  const tightness = ((block.grip + load) / 2) * feel.strength;
  // No pull drags the tower farther than the width of a block.
  const forward = Math.min(blockWidth, 0.4 * rough * tightness);
  // The tower follows the side the block strayed to.
  const strayed = path.reduce(
    (most, [, , side]) => (Math.abs(side) > Math.abs(most) ? side : most),
    0,
  );
  const sideways = Math.min(blockWidth, 0.2 * crooked * tightness) * Math.sign(strayed);
  const [shiftX, shiftY] = runsAlongX(from) ? [forward, sideways] : [sideways, forward];
  const isOut = (path.at(-1)?.[1] ?? 0) >= blockLength;
  const kept = isOut ? without(levels, id) : levels;
  return {
    levels: kept.map((level, index) =>
      index > from
        ? level.map((other) => ({ ...other, x: other.x + shiftX, y: other.y + shiftY }))
        : level,
    ),
    held: isOut ? block : null,
    sway: 0.65 * rough * tightness + (0.32 * crooked + 3 * late) * feel.strength,
  };
}

export function freeSlots(levels: Levels): Slot[] {
  if (topIsFull(levels)) return slots;
  const taken = levels.at(-1)?.map((block) => block.slot) ?? [];
  return slots.filter((slot) => !taken.includes(slot));
}

export function placeBlock(levels: Levels, block: Block, slot: Slot): Levels {
  const grown = topIsFull(levels) ? [...levels, []] : levels;
  const top = grown.length - 1;
  // The level under the top is always full, so its middle is where the tower has moved to.
  const base = grown[top - 1] ?? [];
  const middleX = base.reduce((sum, { x }) => sum + x, 0) / base.length;
  const middleY = base.reduce((sum, { y }) => sum + y, 0) / base.length;
  const placed: Block = {
    ...block,
    slot,
    x: middleX + (runsAlongX(top) ? 0 : slotOffset(slot)),
    y: middleY + (runsAlongX(top) ? slotOffset(slot) : 0),
  };
  return grown.map((level, index) => (index === top ? [...level, placed] : level));
}
