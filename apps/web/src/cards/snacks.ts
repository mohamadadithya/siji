// The characters: market snacks, one per color. Each keeps the basic shape of its color
// (triangle, circle, square, diamond), so colors can also be told apart by shape. Drawn in a
// box of about -1 to 1 around the center; the card moves and scales them.
import type { Mood, Part, Suit } from './cards';
import { heart, oval } from './paths';

export type Snack = Suit | 'back' | 'dare' | 'cenilWarm' | 'cenilCool';
export type Shape = Omit<Part, 't'>;

const ink = '#23123A';
export const fill = (d: string, f: string): Shape => ({ d, f, s: 'none', sw: 0 });
export const line = (d: string, s: string, sw: number): Shape => ({ d, f: 'none', s, sw });
export const rounded = (d: string, f: string, sw: number): Shape => ({ d, f, s: f, sw });
// Grains, seeds or flakes: many small ovals at uneven angles, in one path.
export const crumbs = (points: [number, number][], rx: number, ry: number, f: string, twist = 47) =>
  fill(points.map(([x, y], index) => oval(x, y, rx, ry, (index * twist) % 180)).join(''), f);
const square = 'M-.92 -.92 H.92 V.92 H-.92 Z';
const layer = (row: number) => `M-.92 ${-0.92 + row * 0.368} h1.84 v.372 h-1.84 Z`;

// Cenil: a soft tapioca jelly in two colors, rolled in grated coconut.
const cenil = (left: string, right: string): Shape[] => [
  fill('M0 -.86 A1.12 .86 0 0 0 0 .86 Z', left),
  fill('M0 -.86 A1.12 .86 0 0 1 0 .86 Z', right),
  line('M-.78 -.3 Q-.6 -.62 -.24 -.68', '#FFFFFF', 0.1),
  crumbs(
    [
      [-0.8, 0.2],
      [-0.55, 0.52],
      [-0.2, 0.7],
      [0.2, 0.72],
      [0.56, 0.5],
      [0.82, 0.16],
      [0.7, -0.38],
      [0.36, -0.66],
      [0.02, -0.74],
    ],
    0.04,
    0.1,
    '#FFFFFF',
    53,
  ),
];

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
  // The pair on the Loro card: between them they have the four colors it can take.
  cenilWarm: cenil('#FF9C8C', '#FFD977'),
  cenilCool: cenil('#8FB4FF', '#C79BF0'),
};

// Where the eyes sit and how large the face is: triangles and diamonds are narrow.
const faces: Record<Snack, { y: number; size: number }> = {
  koral: { y: 0.12, size: 0.7 },
  kunyit: { y: -0.12, size: 0.94 },
  laut: { y: -0.12, size: 0.94 },
  plum: { y: -0.12, size: 0.76 },
  back: { y: -0.1, size: 0.94 },
  dare: { y: 0.1, size: 0.86 },
  cenilWarm: { y: -0.06, size: 0.92 },
  cenilCool: { y: -0.06, size: 0.92 },
};

const lipstick = '#E5245E';
const pout = (x: number, y: number, s: number) =>
  `M${x - 0.24 * s} ${y} q${0.12 * s} ${-0.2 * s} ${0.24 * s} ${-0.06 * s} q${0.12 * s} ${-0.14 * s} ${0.24 * s} ${0.06 * s} q${-0.24 * s} ${0.3 * s} ${-0.48 * s} 0 Z`;

// What each character puts on for the night market, over its face.
function nightWear(snack: Snack, mood: Mood): Shape[] {
  const { y, size: s } = faces[snack];
  const sides = [-1, 1];
  const mouth = y + 0.42 * s;
  switch (snack) {
    // Glasses shaped like hearts.
    case 'koral':
      return [
        line(`M${-0.1 * s} ${y - 0.04 * s} h${0.2 * s}`, lipstick, 0.09 * s),
        ...sides.map((side) => fill(heart(side * 0.4 * s, y, 0.36 * s), lipstick)),
        ...sides.map((side) =>
          line(
            `M${side * 0.4 * s - 0.2 * s} ${y - 0.08 * s} l${0.1 * s} ${-0.1 * s}`,
            '#FFFFFF',
            0.07 * s,
          ),
        ),
      ];
    // Dark sunglasses.
    case 'kunyit':
      return [
        line(`M${-0.72 * s} ${y - 0.16 * s} H${0.72 * s}`, ink, 0.11 * s),
        ...sides.map((side) =>
          fill(
            `M${side * 0.36 * s - 0.29 * s} ${y - 0.18 * s} h${0.58 * s} v${0.14 * s} q0 ${0.28 * s} ${-0.29 * s} ${0.28 * s} q${-0.29 * s} 0 ${-0.29 * s} ${-0.28 * s} Z`,
            ink,
          ),
        ),
        ...sides.map((side) =>
          line(`M${side * 0.36 * s - 0.16 * s} ${y} l${0.12 * s} ${-0.1 * s}`, '#FFFFFF', 0.06 * s),
        ),
      ];
    // A raised eyebrow, a thin moustache and a bow tie.
    case 'laut':
      return [
        line(`M${-0.56 * s} ${y - 0.32 * s} h${0.36 * s}`, ink, 0.09 * s),
        line(`M${0.18 * s} ${y - 0.4 * s} q${0.2 * s} ${-0.16 * s} ${0.38 * s} 0`, ink, 0.09 * s),
        line(
          `M0 ${mouth - 0.13 * s} q${-0.14 * s} ${-0.1 * s} ${-0.34 * s} ${0.04 * s} M0 ${mouth - 0.13 * s} q${0.14 * s} ${-0.1 * s} ${0.34 * s} ${0.04 * s}`,
          ink,
          0.1 * s,
        ),
        rounded('M0 .74 L-.36 .56 V.92 Z M0 .74 L.36 .56 V.92 Z', lipstick, 0.08),
        fill(oval(0, 0.74, 0.1, 0.1), '#FFD977'),
      ];
    // Heavy eyelids with lashes, and lipstick.
    case 'plum':
      return [
        ...(mood === 'sleepy' ? [] : sides.flatMap((side) => eyelid(side, y, s))),
        fill(oval(0.42 * s, mouth - 0.02 * s, 0.045 * s, 0.045 * s), ink),
      ];
    case 'back':
      return sides.map((side) =>
        fill(oval(side * 0.56 * s, y + 0.3 * s, 0.13 * s, 0.08 * s), '#FF8AA8'),
      );
    // The mark of a kiss on the cheek.
    case 'dare':
      return [fill(pout(-0.4, 0.74, 0.62), lipstick)];
    // Hearts rise between the two.
    case 'cenilWarm':
      return [
        fill(heart(-0.36, -1.56, 0.2), '#FF8AD0'),
        fill(heart(-0.02, -1.86, 0.12), '#FF8AD0'),
      ];
    case 'cenilCool':
      return [];
  }
}

function eyelid(side: number, y: number, s: number): Shape[] {
  const x = side * 0.36 * s;
  const r = 0.25 * s;
  const lash = (out: number, up: number) =>
    `M${x + side * out * r} ${y - 0.1 * r} l${side * 0.12 * s} ${-up * s}`;
  return [
    { ...fill(`M${x - r} ${y} A${r} ${r} 0 0 1 ${x + r} ${y} Z`, '#E27BD0'), eye: true },
    {
      ...line(`M${x - r} ${y} H${x + r} ${lash(1, 0.12)} ${lash(0.7, 0.2)}`, ink, 0.07 * s),
      eye: true,
    },
  ];
}

// At night the klepon, the lemper and one cenil wink, and those with lipstick pout instead of smiling.
const winks: Snack[] = ['back', 'dare', 'cenilWarm'];
const pouts: Snack[] = ['plum', 'back', 'cenilCool'];

function face(snack: Snack, mood: Mood, night: boolean): Shape[] {
  const { y, size } = faces[snack];
  const eyes = [-1, 1].flatMap((side): Shape[] => {
    const x = side * 0.36 * size;
    const winking = night && mood === 'happy' && side === 1 && winks.includes(snack);
    if (mood === 'sleepy' || winking) {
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
  if (night && pouts.includes(snack)) return [...eyes, fill(pout(0, mouth, size), lipstick)];
  const smile = `M${-0.24 * size} ${mouth - 0.06 * size} q${0.24 * size} ${0.34 * size} ${0.48 * size} 0 Z`;
  return [...eyes, fill(smile, ink)];
}

// `turn` goes before the move and scale, such as a rotation around a point on the card.
export function snackParts(
  snack: Snack,
  mood: Mood,
  place: { x: number; y: number; size: number; turn?: string },
  night = false,
): Part[] {
  const t = `${place.turn ?? ''} translate(${place.x} ${place.y}) scale(${place.size})`.trim();
  const wear = night ? nightWear(snack, mood) : [];
  return [...bodies[snack], ...face(snack, mood, night), ...wear].map((shape) => ({ ...shape, t }));
}

// A counting frame with ten beads, for the Bebas cards.
const beads = ['#FF6B57', '#FFC83D', '#FFFFFF', '#5C90F2', '#B583E8'];
const beadRow = (y: number, places: number[]) =>
  places.map((x, index) => line(`M${x} ${y - 0.13} v.26`, beads[index] ?? ink, 0.19));
const abacus: Shape[] = [
  rounded('M-1.3 -.5 H1.3 V.5 H-1.3 Z', '#8A5A34', 0.2),
  fill('M-1.2 -.4 H1.2 V.4 H-1.2 Z', '#FFF4D6'),
  line('M-1.2 -.19 H1.2 M-1.2 .2 H1.2', '#6B4226', 0.05),
  ...beadRow(-0.19, [-1.04, -0.81, -0.58, 0.8, 1.03]),
  ...beadRow(0.2, [-1.04, -0.02, 0.57, 0.8, 1.03]),
];

const placed = (shapes: Shape[], place: { x: number; y: number; size: number }): Part[] =>
  shapes.map((shape) => ({
    ...shape,
    t: `translate(${place.x} ${place.y}) scale(${place.size})`,
  }));
export const abacusParts = (place: { x: number; y: number; size: number }) => placed(abacus, place);

function bigBeads(y: number, places: number[]): Shape[] {
  const colors = ['#FF6B57', '#FFC83D', '#5C90F2'];
  return places.map((x, index) => line(`M${x} ${y - 0.1} v.2`, colors[index] ?? ink, 0.26));
}

// The counting frame as a character, for the logo of Siji Ngitung: beads above and below a face.
const abacusFace: Shape[] = [
  rounded('M-.98 -.86 H.98 V.86 H-.98 Z', '#8A5A34', 0.26),
  fill('M-.9 -.78 H.9 V.78 H-.9 Z', '#FFF4D6'),
  line('M-.9 -.5 H.9 M-.9 .56 H.9', '#6B4226', 0.07),
  ...bigBeads(-0.5, [-0.66, -0.36, 0.66]),
  ...bigBeads(0.56, [-0.66, 0.36, 0.66]),
  ...[-1, 1].flatMap((side) => [
    fill(oval(side * 0.36, -0.06, 0.19, 0.19), ink),
    fill(oval(side * 0.36 + 0.06, -0.12, 0.07, 0.07), '#FFFFFF'),
  ]),
  fill('M-.17 .06 q.17 .28 .34 0 Z', ink),
];

export const abacusFaceParts = (place: { x: number; y: number; size: number }) =>
  placed(abacusFace, place);
