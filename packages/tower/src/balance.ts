import type { Color } from '@siji/engine';

export type Slot = 0 | 1 | 2;
export type Grip = 1 | 2 | 3;
// `x` and `y`: the middle of the block, in units, from where the middle of the tower began.
export type Block = { id: number; color: Color; grip: Grip; slot: Slot; x: number; y: number };
// From the bottom up.
export type Levels = Block[][];

export const blockLength = 72;
export const blockWidth = 24;
export const blockHeight = 19;
export const blocksPerLevel = 3;

type Point = [number, number];
type Rect = { left: number; right: number; back: number; front: number };

// Even levels run along x, odd ones along y.
export const runsAlongX = (level: number) => level % 2 === 0;

function footprint({ x, y }: Block, level: number): Rect {
  const halfX = (runsAlongX(level) ? blockLength : blockWidth) / 2;
  const halfY = (runsAlongX(level) ? blockWidth : blockLength) / 2;
  return { left: x - halfX, right: x + halfX, back: y - halfY, front: y + halfY };
}

function contactCorners(upper: Rect, lower: Rect): Point[] {
  const left = Math.max(upper.left, lower.left);
  const right = Math.min(upper.right, lower.right);
  const back = Math.max(upper.back, lower.back);
  const front = Math.min(upper.front, lower.front);
  if (left >= right || back >= front) return [];
  return [
    [left, back],
    [left, front],
    [right, back],
    [right, front],
  ];
}

const turn = (a: Point, b: Point, c: Point) =>
  (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

// Andrew's monotone chain, counterclockwise.
function convexHull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (ordered: Point[]) => {
    const chain: Point[] = [];
    for (const point of ordered) {
      while (chain.length > 1) {
        const [before, last] = chain.slice(-2) as [Point, Point];
        if (turn(before, last, point) > 0) break;
        chain.pop();
      }
      chain.push(point);
    }
    return chain.slice(0, -1);
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

// From the point to the nearest edge of the hull; negative outside it.
function distanceInside(hull: Point[], point: Point) {
  const distances = hull.map((from, index) => {
    const to = hull[(index + 1) % hull.length] as Point;
    return turn(from, to, point) / Math.hypot(to[0] - from[0], to[1] - from[1]);
  });
  return Math.min(...distances);
}

// The boundary under `level`: how far the center of mass of everything above it is from the edge
// of what carries it, and which way it leans. Everything above counts as one rigid piece.
export type Support = { level: number; room: number; lean: Point };

export function supports(levels: Levels): Support[] {
  const found: Support[] = [];
  let count = 0;
  let sumX = 0;
  let sumY = 0;
  for (let level = levels.length - 1; level > 0; level--) {
    const upper = levels[level] ?? [];
    const lower = levels[level - 1] ?? [];
    for (const { x, y } of upper) {
      count++;
      sumX += x;
      sumY += y;
    }
    const corners = upper.flatMap((above) =>
      lower.flatMap((below) =>
        contactCorners(footprint(above, level), footprint(below, level - 1)),
      ),
    );
    if (corners.length === 0) {
      found.push({ level, room: -Infinity, lean: [0, 0] });
      continue;
    }
    const center: Point = [sumX / count, sumY / count];
    const middleX = corners.reduce((sum, [x]) => sum + x, 0) / corners.length;
    const middleY = corners.reduce((sum, [, y]) => sum + y, 0) / corners.length;
    found.push({
      level,
      room: distanceInside(convexHull(corners), center),
      lean: [center[0] - middleX, center[1] - middleY],
    });
  }
  return found;
}

const heightShare = (levels: Levels, level: number) => (levels.length - level) / levels.length;

// Where the tower gives way under this sway, or null while it stands. The more tower above a
// boundary, the more the sway counts there.
export function fallsAt(levels: Levels, sway = 0): Support | null {
  const spare = (support: Support) => support.room - sway * heightShare(levels, support.level);
  const weakest = supports(levels).reduce<Support | null>(
    (worst, support) => (worst === null || spare(support) < spare(worst) ? support : worst),
    null,
  );
  return weakest && spare(weakest) <= 0 ? weakest : null;
}

// How close the sway brings the tower to falling: 0 is calm, 1 falls.
export function strain(levels: Levels, sway: number) {
  const parts = supports(levels).map(({ level, room }) =>
    room <= 0 ? 1 : (sway * heightShare(levels, level)) / room,
  );
  return Math.min(1, Math.max(0, ...parts));
}
