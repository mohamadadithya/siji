// The characters: market snacks, one per color. Each keeps the basic shape of its color
// (triangle, circle, square, diamond), so colors can also be told apart by shape. Drawn in a
// box of about -1 to 1 around the center; the card moves and scales them.
import type { Mood, Part, Suit } from './cards';
import { oval } from './paths';

export type Snack = Suit | 'back' | 'dare';
type Shape = Omit<Part, 't'>;

const ink = '#23123A';
const fill = (d: string, f: string): Shape => ({ d, f, s: 'none', sw: 0 });
const line = (d: string, s: string, sw: number): Shape => ({ d, f: 'none', s, sw });
const rounded = (d: string, f: string, sw: number): Shape => ({ d, f, s: f, sw });
// Grains, seeds or flakes: many small ovals at uneven angles, in one path.
const crumbs = (points: [number, number][], rx: number, ry: number, f: string, twist = 47) =>
  fill(points.map(([x, y], index) => oval(x, y, rx, ry, (index * twist) % 180)).join(''), f);
const square = 'M-.92 -.92 H.92 V.92 H-.92 Z';
const layer = (row: number) => `M-.92 ${-0.92 + row * 0.368} h1.84 v.372 h-1.84 Z`;

const bodies: Record<Snack, Shape[]> = {
  // Tumpeng: a cone of red rice with a chili on top, on a woven tray with egg and cucumber.
  koral: [
    fill(oval(0, 0.9, 1.34, 0.26), '#A96D3C'),
    fill(oval(0, 0.84, 1.22, 0.2), '#E8B47A'),
    rounded(
      'M0 -1 Q.14 -.98 .24 -.78 L1 .78 Q0 1.02 -1 .78 L-.24 -.78 Q-.14 -.98 0 -1 Z',
      '#FFD3C9',
      0.1,
    ),
    fill('M.3 -.6 L1 .78 Q.6 .9 .4 .9 Z', '#F3AB9B'),
    crumbs(
      [
        [-0.5, 0.5],
        [-0.2, 0.72],
        [0.3, 0.7],
        [-0.06, -0.42],
        [0.1, -0.2],
        [-0.22, -0.1],
        [-0.62, 0.72],
        [0.02, 0.84],
      ],
      0.035,
      0.075,
      '#FFFFFF',
      41,
    ),
    line('M0 -1.02 Q-.06 -1.3 .18 -1.4', '#1D8F5A', 0.1),
    fill('M-.16 -.9 Q0 -1.2 .16 -.9 Q0 -.74 -.16 -.9 Z', '#C93C2B'),
    fill(oval(-0.98, 0.8, 0.2, 0.13), '#FFFFFF'),
    fill(oval(-0.98, 0.8, 0.075, 0.075), '#FFB01F'),
    fill(oval(0.96, 0.8, 0.19, 0.12), '#1D8F5A'),
    fill(oval(0.96, 0.8, 0.12, 0.07), '#A8DFA0'),
  ],
  // Onde-onde: a fried ball covered in sesame.
  kunyit: [
    fill(oval(0, 0, 1, 1), '#E08F22'),
    fill(oval(-0.06, -0.07, 0.9, 0.9), '#F2AC40'),
    crumbs(
      [
        [-0.7, -0.3],
        [-0.45, -0.66],
        [-0.08, -0.84],
        [0.34, -0.74],
        [0.68, -0.4],
        [0.84, 0.02],
        [-0.86, 0.1],
        [-0.72, 0.5],
        [-0.36, 0.82],
        [0.12, 0.88],
        [0.52, 0.7],
        [0.78, 0.4],
        [0.12, -0.56],
        [-0.24, -0.46],
      ],
      0.05,
      0.09,
      '#FFF4D6',
    ),
  ],
  // Kue lapis: steamed layers, blue from butterfly pea.
  laut: [
    fill(square, '#9CC0FF'),
    fill(layer(1), '#5C90F2'),
    fill(layer(2), '#C4DAFF'),
    fill(layer(3), '#3F7BEA'),
    line(square, '#9CC0FF', 0.12),
  ],
  // Wajik: a diamond of sticky rice.
  plum: [
    rounded('M0 -1.1 L1.1 0 L0 1.1 L-1.1 0 Z', '#9A68CC', 0.2),
    crumbs(
      [
        [0, -0.82],
        [0.42, -0.46],
        [0.78, 0.02],
        [0.42, 0.5],
        [-0.12, -0.56],
        [-0.6, 0.24],
      ],
      0.06,
      0.11,
      '#7D4BAB',
    ),
    crumbs(
      [
        [-0.4, -0.44],
        [-0.76, 0],
        [-0.42, 0.52],
        [0, 0.88],
        [0.16, 0.74],
        [0.62, -0.24],
      ],
      0.06,
      0.11,
      '#C9A3EE',
    ),
  ],
  // Klepon: a green ball rolled in grated coconut, for the back of the cards.
  back: [
    fill(oval(0, 0, 1, 1), '#25917F'),
    fill(oval(-0.06, -0.07, 0.9, 0.9), '#35AF9C'),
    crumbs(
      [
        [-0.62, -0.36],
        [-0.34, -0.62],
        [0.02, -0.78],
        [0.36, -0.62],
        [0.64, -0.36],
        [0.76, 0.06],
        [0.6, 0.42],
        [0.34, 0.7],
        [-0.06, 0.78],
        [-0.42, 0.64],
        [-0.68, 0.34],
        [-0.8, -0.02],
        [-0.04, -0.52],
        [0.26, -0.42],
        [-0.3, 0.42],
      ],
      0.035,
      0.09,
      '#EAFBF3',
      67,
    ),
  ],
  // Lemper: sticky rice rolled in a banana leaf, with a headband and a determined look, for the
  // WANI! cards.
  dare: [
    fill(oval(0, -0.98, 0.5, 0.2), '#FFF4D6'),
    fill(oval(0, 1, 0.5, 0.2), '#FFF4D6'),
    rounded('M-.7 -.94 Q0 -.78 .7 -.94 V.96 Q0 1.12 -.7 .96 Z', '#3FA35B', 0.12),
    fill('M.28 -.86 L.7 -.94 V.96 L.28 1.04 Z', '#2F8549'),
    line('M-.48 -.2 V.92 M-.2 .5 V1 M.12 .5 V1 M.5 -.2 V.92', '#7CC98E', 0.05),
    fill('M.7 -.66 L1.16 -.92 L1.08 -.6 L1.22 -.34 L.7 -.48 Z', '#D63A2E'),
    fill('M-.78 -.74 Q0 -.58 .78 -.74 V-.42 Q0 -.26 -.78 -.42 Z', '#D63A2E'),
    fill(oval(0, -0.5, 0.13, 0.13), '#FFFFFF'),
    line('M-.56 -.3 L-.16 -.16 M.56 -.3 L.16 -.16', ink, 0.1),
  ],
};

// Where the eyes sit and how large the face is: triangles and diamonds are narrow.
const faces: Record<Snack, { y: number; size: number }> = {
  koral: { y: 0.12, size: 0.7 },
  kunyit: { y: -0.12, size: 0.94 },
  laut: { y: -0.12, size: 0.94 },
  plum: { y: -0.12, size: 0.76 },
  back: { y: -0.1, size: 0.94 },
  dare: { y: 0.1, size: 0.86 },
};

function face(snack: Snack, mood: Mood): Shape[] {
  const { y, size } = faces[snack];
  const eyes = [-1, 1].flatMap((side): Shape[] => {
    const x = side * 0.36 * size;
    if (mood === 'sleepy') {
      const lid = `M${x - 0.17 * size} ${y} q${0.17 * size} ${0.2 * size} ${0.34 * size} 0`;
      return [line(lid, ink, 0.11 * size)];
    }
    return [
      { ...fill(oval(x, y, 0.23 * size, 0.23 * size), '#FFFFFF'), eye: true },
      {
        ...fill(oval(x + 0.05 * size, y + 0.04 * size, 0.12 * size, 0.12 * size), ink),
        eye: true,
      },
    ];
  });
  const mouth = y + 0.42 * size;
  if (mood === 'surprised') return [...eyes, fill(oval(0, mouth, 0.14 * size, 0.18 * size), ink)];
  if (mood === 'sleepy') {
    return [...eyes, line(`M${-0.1 * size} ${mouth} h${0.2 * size}`, ink, 0.11 * size)];
  }
  const smile = `M${-0.24 * size} ${mouth - 0.06 * size} q${0.24 * size} ${0.34 * size} ${0.48 * size} 0 Z`;
  return [...eyes, fill(smile, ink)];
}

// `turn` goes before the move and scale, such as a rotation around a point on the card.
export function snackParts(
  snack: Snack,
  mood: Mood,
  place: { x: number; y: number; size: number; turn?: string },
): Part[] {
  const t = `${place.turn ?? ''} translate(${place.x} ${place.y}) scale(${place.size})`.trim();
  return [...bodies[snack], ...face(snack, mood)].map((shape) => ({ ...shape, t }));
}
