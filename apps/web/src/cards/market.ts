// What the cells of Siji Juragan look like: the landmark of every city, the other properties, and
// the places nobody can buy. Drawn in a box of about -1 to 1 around the center, in the style of
// the characters.
import { cellKind, propertyAt } from '@siji/engine';
import { oval } from './paths';
import { crumbs, fill, line, rounded, type Shape } from './snacks';

export const ink = '#23123A';
const leaf = '#3FA35B';
const red = '#D63A2E';
const gold = '#FFC83D';
const stone = '#B9B3C4';
const sea = '#2B6BE4';
const white = '#FFFFFF';
const wood = '#B96A16';

const outlined = (d: string, f: string, s = ink, sw = 0.08): Shape => ({ d, f, s, sw });
const box = (left: number, top: number, right: number, bottom: number) =>
  `M${left} ${top} H${right} V${bottom} H${left} Z`;
const waves = (y: number) => line(`M-.8 ${y} q.2 -.14 .4 0 t.4 0 t.4 0 t.4 0`, sea, 0.12);
// Doors and windows with a round top, by their middle.
const arches = (xs: number[], top: number, bottom: number, half: number, f: string) =>
  fill(
    xs
      .map(
        (x) =>
          `M${x - half} ${bottom} V${top + half} a${half} ${half} 0 0 1 ${2 * half} 0 V${bottom} Z`,
      )
      .join(''),
    f,
  );

// In the order of the properties.
const pictures: Shape[][] = [
  // Banda Aceh: the black domes of Masjid Raya Baiturrahman.
  [
    outlined(
      'M-.92 .78 V-.34 L-.82 -.6 L-.72 -.34 V.78 Z M.72 .78 V-.34 L.82 -.6 L.92 -.34 V.78 Z',
      white,
    ),
    outlined(box(-0.72, 0.14, 0.72, 0.78), white),
    outlined(
      'M-.7 .14 Q-.78 -.2 -.5 -.34 Q-.22 -.2 -.3 .14 Z M.7 .14 Q.78 -.2 .5 -.34 Q.22 -.2 .3 .14 Z',
      ink,
    ),
    outlined('M-.32 .14 Q-.52 -.38 0 -.66 Q.52 -.38 .32 .14 Z', ink),
    line('M0 -.68 V-.92', gold, 0.1),
    line('M-.18 -.24 Q-.14 -.38 -.02 -.46', stone, 0.06),
    arches([-0.48, 0, 0.48], 0.34, 0.76, 0.13, wood),
  ],
  // Bukittinggi: Jam Gadang, with the curved roof of a Minangkabau house.
  [
    outlined(box(-0.52, 0.58, 0.52, 0.84), stone),
    outlined('M-.32 .58 L-.27 -.34 H.27 L.32 .58 Z', white),
    outlined(
      'M-.62 -.94 Q-.36 -.62 0 -.62 Q.36 -.62 .62 -.94 Q.6 -.36 .4 -.32 H-.4 Q-.6 -.36 -.62 -.94 Z',
      wood,
    ),
    line('M0 -.64 V-.9', wood, 0.1),
    outlined(oval(0, -0.02, 0.2, 0.2), '#FFF3D1', ink, 0.07),
    line('M0 -.14 V-.02 L.09 .04', ink, 0.06),
    arches([0], 0.3, 0.56, 0.1, wood),
  ],
  // Palembang: the towers of Jembatan Ampera over the Musi.
  [
    line('M-.95 .2 L-.38 -.5 M.95 .2 L.38 -.5 M-.38 -.44 H.38', red, 0.08),
    outlined(`${box(-0.52, -0.84, -0.26, 0.56)} ${box(0.26, -0.84, 0.52, 0.56)}`, red),
    outlined(box(-0.98, 0.14, 0.98, 0.32), gold),
    waves(0.74),
  ],
  // Medan: Istana Maimun, the yellow palace.
  [
    outlined(box(-0.88, 0.08, 0.88, 0.76), gold),
    outlined('M-.98 .08 L-.76 -.24 H.76 L.98 .08 Z', '#5B3A78'),
    outlined(box(-0.32, -0.28, 0.32, 0.76), gold),
    outlined('M-.46 -.28 Q-.34 -.6 0 -.86 Q.34 -.6 .46 -.28 Z', '#5B3A78'),
    arches([-0.72, -0.47, 0.47, 0.72], 0.26, 0.74, 0.08, white),
    arches([0], 0.2, 0.74, 0.17, white),
    arches([-0.12, 0.12], -0.18, 0.06, 0.07, white),
  ],
  // Pontianak: Tugu Khatulistiwa, on the equator.
  [
    outlined(box(-0.56, 0.62, 0.56, 0.84), stone),
    line('M-.2 .6 V.16 M.2 .6 V.16', ink, 0.14),
    line('M0 .6 V-.9', ink, 0.14),
    outlined(oval(0, -0.28, 0.5, 0.5), 'none', ink, 0.14),
    outlined(oval(0, -0.28, 0.2, 0.5), 'none', ink, 0.08),
    line('M-.9 -.28 H.84 M.64 -.46 L.88 -.28 L.64 -.1', red, 0.13),
  ],
  // Banjarmasin: a seller on the floating market.
  [
    outlined('M-.02 .34 Q0 -.16 .3 -.16 Q.6 -.16 .62 .34 Z', '#FF6B57'),
    outlined(oval(0.3, -0.3, 0.2, 0.2), '#E3A673', ink, 0.07),
    outlined('M-.12 -.36 L.3 -.84 L.72 -.36 Q.3 -.22 -.12 -.36 Z', '#F3CF8A'),
    outlined(oval(-0.62, 0.18, 0.18, 0.18), gold, ink, 0.07),
    outlined(oval(-0.18, 0.18, 0.18, 0.18), leaf, ink, 0.07),
    outlined(oval(-0.4, 0, 0.18, 0.18), red, ink, 0.07),
    outlined('M-1 .2 Q0 .46 1 .2 Q.8 .68 .4 .68 H-.4 Q-.8 .68 -1 .2 Z', wood),
    waves(0.84),
  ],
  // Manado: a fish above the coral of Bunaken.
  [
    line('M-.5 .84 V.4 M-.5 .62 L-.74 .42 M-.5 .6 L-.28 .36', red, 0.17),
    line('M.46 .84 V.56 M.46 .72 L.68 .52 M.46 .74 L.24 .6', '#F58CB4', 0.16),
    outlined('M.42 -.24 L.9 -.62 V.14 Z', gold),
    outlined(
      'M-.84 -.2 Q-.44 -.8 .1 -.68 Q.46 -.56 .58 -.24 Q.4 .14 0 .22 Q-.5 .26 -.84 -.2 Z',
      gold,
    ),
    fill('M-.16 -.68 Q.02 -.24 -.16 .2 L.04 .2 Q.22 -.24 .06 -.68 Z', sea),
    fill(oval(-0.48, -0.26, 0.1, 0.1), ink),
  ],
  // Makassar: the steep roofs inside Benteng Rotterdam.
  [
    outlined(box(-0.62, -0.16, 0.62, 0.5), white),
    outlined('M-.8 -.14 L-.5 -.84 H.5 L.8 -.14 Z', red),
    fill(`${box(-0.42, 0.02, -0.2, 0.26)} ${box(0.2, 0.02, 0.42, 0.26)}`, leaf),
    outlined(
      'M-.94 .84 V.3 H-.66 V.44 H-.42 V.3 H-.14 V.44 H.14 V.3 H.42 V.44 H.66 V.3 H.94 V.84 Z',
      stone,
    ),
    arches([0], 0.54, 0.82, 0.13, ink),
  ],
  // Ambon: Gong Perdamaian Dunia.
  [
    line('M-.7 .78 V-.6 M.7 .78 V-.6', wood, 0.14),
    line('M-.82 -.62 H.82', red, 0.16),
    line('M-.3 -.58 L-.22 -.3 M.3 -.58 L.22 -.3', ink, 0.07),
    outlined(oval(0, 0.16, 0.52, 0.52), gold),
    outlined(oval(0, 0.16, 0.32, 0.32), '#F0A81C', ink, 0.06),
    outlined(oval(0, 0.16, 0.12, 0.12), '#FFF3D1', ink, 0.06),
  ],
  // Jayapura: the red arch of Jembatan Youtefa.
  [
    line('M-.5 -.1 V.3 M-.25 -.3 V.3 M0 -.38 V.3 M.25 -.3 V.3 M.5 -.1 V.3', ink, 0.06),
    line('M-.84 .3 Q0 -1.06 .84 .3', ink, 0.26),
    line('M-.84 .3 Q0 -1.06 .84 .3', red, 0.14),
    outlined(box(-0.98, 0.26, 0.98, 0.44), stone),
    waves(0.72),
  ],
  // Labuan Bajo: a Komodo dragon.
  [
    line('M.94 -.2 L1.06 -.1 M.94 -.2 L1.08 -.24', red, 0.06),
    line('M-.28 .3 L-.42 .66 H-.2 M.3 .28 L.38 .66 H.6', '#5F6B3A', 0.2),
    outlined(
      'M-1 .62 Q-.7 .5 -.56 .12 Q-.3 -.26 .1 -.2 Q.34 -.2 .46 -.44 Q.6 -.62 .84 -.52 Q1.02 -.42 .96 -.24 Q.8 -.1 .66 -.08 Q.6 .3 .3 .4 H-.22 Q-.6 .76 -1 .62 Z',
      '#8C9A55',
    ),
    fill(oval(0.68, -0.36, 0.07, 0.08), ink),
    crumbs(
      [
        [-0.4, 0.14],
        [-0.1, 0],
        [0.2, 0.1],
        [-0.14, 0.24],
        [0.4, -0.06],
      ],
      0.05,
      0.08,
      '#5F6B3A',
    ),
  ],
  // Denpasar: Bajra Sandhi, shaped like the bell of a priest.
  [
    outlined(box(-0.84, 0.64, 0.84, 0.84), '#F0A35E'),
    outlined(box(-0.62, 0.36, 0.62, 0.64), stone),
    outlined('M-.5 .36 Q-.5 -.1 -.24 -.3 H.24 Q.5 -.1 .5 .36 Z', '#8E86A0'),
    line('M-.46 .14 H.46', '#F0A35E', 0.1),
    outlined('M-.34 -.3 L-.16 -.52 H.16 L.34 -.3 Z', '#F0A35E'),
    outlined('M-.12 -.52 L0 -.96 L.12 -.52 Z', gold),
    arches([0], 0.44, 0.82, 0.12, ink),
  ],
  // Magelang: the terraces and stupas of Borobudur.
  [
    outlined(box(-0.98, 0.54, 0.98, 0.8), stone),
    outlined(box(-0.76, 0.28, 0.76, 0.54), stone),
    outlined(box(-0.54, 0.02, 0.54, 0.28), stone),
    outlined('M-.3 .02 Q-.34 -.46 0 -.5 Q.34 -.46 .3 .02 Z', '#8E86A0'),
    line('M0 -.52 V-.88', '#8E86A0', 0.13),
    ...[-0.65, 0.65].map((x) =>
      outlined(
        `M${x - 0.13} .28 Q${x - 0.14} .02 ${x} -.06 Q${x + 0.14} .02 ${x + 0.13} .28 Z`,
        '#8E86A0',
        ink,
        0.06,
      ),
    ),
    arches([0], 0.42, 0.8, 0.13, ink),
  ],
  // Bandung: Gedung Sate, with the skewer on its roof.
  [
    outlined(box(-0.92, 0.24, 0.92, 0.78), white),
    outlined('M-1.02 .24 L-.8 -.02 H.8 L1.02 .24 Z', wood),
    outlined(box(-0.34, -0.16, 0.34, 0.78), white),
    outlined('M-.5 -.16 L-.26 -.48 H.26 L.5 -.16 Z', wood),
    line('M0 -.48 V-.98', ink, 0.06),
    outlined(`${oval(0, -0.58, 0.1, 0.07)} ${oval(0, -0.74, 0.1, 0.07)}`, gold, ink, 0.05),
    arches([-0.64, 0.64], 0.38, 0.66, 0.11, '#8FB6F5'),
    arches([0], 0.24, 0.76, 0.16, ink),
  ],
  // Surabaya: the shark and the crocodile.
  [
    outlined(
      'M-.14 .84 Q-.94 .42 -.78 -.26 Q-.62 -.82 -.02 -.92 Q-.06 -.7 -.22 -.58 L-.06 -.44 Q-.36 -.36 -.38 -.02 Q-.36 .36 .04 .6 Z',
      '#6FA3D8',
    ),
    outlined('M-.78 -.2 L-1.02 .16 L-.72 .2 Z', '#6FA3D8'),
    fill(oval(-0.4, -0.6, 0.07, 0.08), ink),
    outlined(
      'M.1 -.84 Q.9 -.66 .86 .04 Q.84 .52 .4 .84 L.02 .86 L.24 .62 L-.06 .5 Q.34 .4 .42 .04 Q.44 -.4 .1 -.84 Z',
      leaf,
    ),
    line('M.62 -.36 L.76 -.44 M.68 -.08 L.84 -.1 M.64 .2 L.8 .26', '#1D6B3A', 0.09),
    fill(oval(0.5, 0.52, 0.07, 0.08), ink),
  ],
  // Jakarta: Monas and its golden flame.
  [
    outlined(box(-0.7, 0.66, 0.7, 0.84), stone),
    outlined(box(-0.22, 0.34, 0.22, 0.66), white),
    outlined('M-.6 .1 H.6 L.34 .38 H-.34 Z', white),
    outlined('M-.15 .1 L-.08 -.54 H.08 L.15 .1 Z', white),
    outlined(box(-0.2, -0.64, 0.2, -0.52), white),
    outlined('M0 -1 Q.26 -.76 .14 -.64 H-.14 Q-.26 -.76 0 -1 Z', gold),
  ],
  // A commuter train from the front.
  [
    line('M-.5 .7 L-.72 .92 M.5 .7 L.72 .92', ink, 0.12),
    outlined('M-.66 .7 V-.5 Q-.64 -.86 -.3 -.86 H.3 Q.64 -.86 .66 -.5 V.7 Z', white),
    fill('M-.62 .2 H.62 V.44 H-.62 Z', red),
    outlined(
      'M-.5 -.52 Q-.5 -.62 -.38 -.62 H.38 Q.5 -.62 .5 -.52 V-.02 H-.5 Z',
      '#3A4A7A',
      ink,
      0.06,
    ),
    line('M-.34 -.44 L-.44 -.16', white, 0.07),
    fill(`${oval(-0.44, 0.57, 0.08, 0.08)} ${oval(0.44, 0.57, 0.08, 0.08)}`, gold),
  ],
  // A container ship.
  [
    outlined(box(-0.56, -0.2, -0.16, 0.14), gold, ink, 0.07),
    outlined(box(-0.16, -0.2, 0.24, 0.14), leaf, ink, 0.07),
    outlined(box(-0.36, -0.54, 0.04, -0.2), '#FF6B57', ink, 0.07),
    outlined(box(0.36, -0.66, 0.74, 0.14), white),
    fill(box(0.44, -0.52, 0.68, -0.34), '#3A4A7A'),
    outlined('M-.96 .14 H.96 L.72 .62 H-.7 Z', red),
    waves(0.82),
  ],
  // A plane that takes off.
  [
    outlined(
      'M-.98 .1 L-.72 .04 L-.46 .26 L.5 -.2 Q.92 -.4 .98 -.2 Q1 -.02 .66 .16 L-.52 .66 Q-.72 .72 -.8 .54 Z',
      white,
    ),
    outlined('M-.02 .06 L-.42 -.56 L-.18 -.64 L.46 -.16 Z', '#6FA3D8'),
    outlined('M.04 .42 L.06 .9 L.26 .84 L.44 .24 Z', '#6FA3D8'),
    fill(`${oval(0.56, -0.02, 0.07, 0.06)} ${oval(0.34, 0.08, 0.07, 0.06)}`, '#3A4A7A'),
    line('M-.96 .88 H-.3', stone, 0.1),
  ],
  // A bus.
  [
    outlined('M-.92 -.5 Q-.92 -.66 -.76 -.66 H.7 Q.84 -.66 .88 -.5 L.96 .1 V.5 H-.92 Z', leaf),
    fill(box(-0.78, -0.44, -0.4, -0.06), white),
    fill(box(-0.28, -0.44, 0.1, -0.06), white),
    fill('M.24 -.44 H.72 L.8 -.06 H.24 Z', '#3A4A7A'),
    line('M-.88 .16 H.9', gold, 0.1),
    outlined(`${oval(-0.5, 0.52, 0.21, 0.21)} ${oval(0.5, 0.52, 0.21, 0.21)}`, stone, ink, 0.12),
  ],
  // A power plant.
  [
    line('M-.56 -.84 q.14 -.12 .28 0 M-.02 -.9 q.14 -.12 .28 0', stone, 0.12),
    outlined('M-.66 .8 L-.56 -.62 H-.28 L-.2 .8 Z M-.12 .8 L-.02 -.68 H.26 L.34 .8 Z', stone),
    fill('M-.57 -.38 H-.27 L-.26 -.18 H-.585 Z M-.035 -.42 H.28 L.29 -.22 H-.05 Z', red),
    outlined(box(-0.9, 0.34, 0.9, 0.82), '#8E86A0'),
    outlined('M.62 -.5 L.3 .24 H.56 L.44 .76 L.92 .04 H.66 L.84 -.5 Z', gold),
  ],
  // A tap with a drop of water.
  [
    line('M-.1 -.52 V-.24 M-.44 -.62 H.24', ink, 0.24),
    line('M-.1 -.52 V-.3 M-.44 -.62 H.24', red, 0.12),
    outlined('M-.92 -.3 H.28 Q.7 -.28 .7 .14 V.26 H.34 V.16 Q.34 .06 .22 .06 H-.92 Z', stone),
    outlined('M.52 .4 Q.78 .72 .52 .88 Q.26 .72 .52 .4 Z', sea),
  ],
];

const places: Record<Exclude<ReturnType<typeof cellKind>, 'property'>, Shape[]> = {
  // Where everyone starts: a gate with flags.
  gate: [
    outlined('M-.84 -.3 h.3 V.9 h-.3 Z M.54 -.3 h.3 V.9 h-.3 Z', '#E8B47A'),
    outlined('M-1.04 -.3 L-.78 -.84 H.78 L1.04 -.3 Z', '#D63A2E'),
    line('M-.5 -.56 H.5', '#FFFFFF', 0.13),
    fill('M-.52 -.24 h.34 l-.17 .32 Z', '#FFC83D'),
    fill('M-.17 -.24 h.34 l-.17 .32 Z', '#2B6BE4'),
    fill('M.18 -.24 h.34 l-.17 .32 Z', '#FF6B57'),
    line('M0 .84 V.34 M-.2 .52 L0 .32 L.2 .52', ink, 0.13),
  ],
  // A present with a bow.
  chance: [
    outlined('M-.72 -.1 H.72 V.86 H-.72 Z', '#FF6B57'),
    outlined('M-.86 -.42 H.86 V-.06 H-.86 Z', '#FF9484'),
    fill('M-.15 -.38 H.15 V.82 H-.15 Z', '#FFC83D'),
    outlined(
      'M0 -.44 Q-.66 -.5 -.56 -.84 Q-.28 -1.06 0 -.44 Q.28 -1.06 .56 -.84 Q.66 -.5 0 -.44 Z',
      '#FFC83D',
    ),
  ],
  // Coins to pay.
  incomeTax: [
    ...[0.62, 0.34, 0.06].map((y) =>
      outlined(
        `M-.66 ${y - 0.14} V${y + 0.06} A.66 .24 0 0 0 .66 ${y + 0.06} V${y - 0.14} Z`,
        '#F0A81C',
      ),
    ),
    outlined(oval(0, -0.1, 0.66, 0.26), '#FFC83D'),
    line('M0 -.98 V-.5 M-.2 -.66 L0 -.46 L.2 -.66', '#D63A2E', 0.15),
  ],
  // A chest with coins, from everyone for everyone.
  fund: [
    outlined('M-.8 -.02 Q-.84 -.66 -.4 -.66 H.4 Q.84 -.66 .8 -.02 Z', '#E8B47A'),
    fill(
      `${oval(-0.34, -0.04, 0.2, 0.16)} ${oval(0.06, -0.1, 0.22, 0.18)} ${oval(0.42, -0.04, 0.2, 0.16)}`,
      gold,
    ),
    outlined(box(-0.86, 0, 0.86, 0.76), wood),
    line('M-.5 .04 V.72 M.5 .04 V.72', '#7A4310', 0.13),
    outlined(box(-0.16, -0.08, 0.16, 0.3), gold),
    line('M0 .08 V.16', ink, 0.1),
  ],
  // A house with its tax bill.
  propertyTax: [
    outlined(box(-0.7, -0.1, 0.34, 0.8), white),
    outlined('M-.94 -.06 L-.18 -.8 L.58 -.06 Z', red),
    arches([-0.3], 0.24, 0.78, 0.16, wood),
    outlined(box(0.1, 0.06, 0.88, 0.94), '#FFF3D1'),
    line('M.26 .26 H.72 M.26 .44 H.72 M.26 .62 H.5', ink, 0.08),
    fill(oval(0.68, 0.74, 0.11, 0.11), red),
  ],
  // Bars, and two hands that hold them.
  jail: [
    outlined(box(-0.82, -0.82, 0.82, 0.82), '#8E86A0'),
    outlined(box(-0.62, -0.62, 0.62, 0.62), ink),
    line('M-.4 -.6 V.6 M0 -.6 V.6 M.4 -.6 V.6', stone, 0.15),
    outlined(
      `${oval(-0.4, 0.12, 0.17, 0.14)} ${oval(0.4, 0.12, 0.17, 0.14)}`,
      '#E3A673',
      ink,
      0.07,
    ),
  ],
  // A parking sign.
  rest: [
    line('M0 .3 V.96', ink, 0.24),
    line('M0 .3 V.92', stone, 0.1),
    outlined(
      'M-.66 -.94 H.66 Q.8 -.94 .8 -.8 V.28 Q.8 .42 .66 .42 H-.66 Q-.8 .42 -.8 .28 V-.8 Q-.8 -.94 -.66 -.94 Z',
      sea,
    ),
    line('M-.22 .16 V-.66 H.1 Q.4 -.64 .4 -.4 Q.4 -.14 .1 -.12 H-.2', white, 0.2),
  ],
  // An officer.
  police: [
    outlined('M-.66 .96 Q-.66 .5 0 .5 Q.66 .5 .66 .96 Z', '#2B6BE4'),
    outlined(oval(0, 0.1, 0.52, 0.52), '#E3A673'),
    fill(oval(-0.2, 0.12, 0.075, 0.09), ink),
    fill(oval(0.2, 0.12, 0.075, 0.09), ink),
    line('M-.3 .32 Q-.1 .22 0 .32 Q.1 .22 .3 .32', ink, 0.11),
    outlined('M-.62 -.14 Q-.84 -.74 0 -.84 Q.84 -.74 .62 -.14 Q0 -.34 -.62 -.14 Z', '#1B4AA8'),
    rounded('M-.58 -.14 Q0 -.34 .58 -.14 Q0 0 -.58 -.14 Z', ink, 0.08),
    fill(oval(0, -0.54, 0.14, 0.14), '#FFC83D'),
  ],
};

export function cellParts(cell: number): Shape[] {
  const kind = cellKind(cell);
  return kind === 'property' ? (pictures[propertyAt(cell)] ?? []) : places[kind];
}
