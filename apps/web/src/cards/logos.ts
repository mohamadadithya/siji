// The logo of each game, on an enamel plate like the ones the snacks stand on at home. Drawn in
// a box of 0 to 100, from the same characters as the cards.
import type { Rules } from '@siji/engine';
import { abacusFaceParts, snackParts } from './snacks';
import { lookOf, type Part, type Suit } from './cards';
import { oval } from './paths';

const ink = '#23123A';
const plate = (rim: string): Part[] => [
  { d: oval(50, 50, 47, 47), f: rim, s: ink, sw: 4, t: '' },
  { d: oval(50, 50, 37, 37), f: '#FFFBF0', s: 'none', sw: 0, t: '' },
];
const card = (suit: Suit, night: boolean, t: string): Part => ({
  d: 'M-17 -26 H17 Q22 -26 22 -21 V21 Q22 26 17 26 H-17 Q-22 26 -22 21 V-21 Q-22 -26 -17 -26 Z',
  f: lookOf(suit, night).bg,
  s: '#FFFFFF',
  sw: 4,
  t,
});
const stroke = (d: string, s: string, sw: number, t = ''): Part => ({ d, f: 'none', s, sw, t });

const logos: Record<Rules['game'], (night: boolean) => Part[]> = {
  // Two cards with the same number, and the tumpeng of the app icon in front.
  siji: (night) => {
    const front = 'translate(41 45) rotate(-10)';
    return [
      ...plate(lookOf('koral', night).bg),
      card('laut', night, 'translate(63 45) rotate(14)'),
      card('koral', night, front),
      stroke('M-13 -13 L-7 -18 V-2', lookOf('koral', night).fg, 6, front),
      ...snackParts('koral', 'happy', { x: 57, y: 62, size: 21 }, night),
    ];
  },
  // shortcut: a stand-in until the plate and tea are drawn.
  nolak: (night) => [
    ...plate(lookOf('kunyit', night).bg),
    ...snackParts('kunyit', 'happy', { x: 50, y: 52, size: 30 }, night),
  ],
  // shortcut: a stand-in until the board and dice are drawn.
  sijido: (night) => [
    ...plate(lookOf('plum', night).bg),
    ...snackParts('plum', 'happy', { x: 50, y: 52, size: 30 }, night),
  ],
  // A counting frame with a face, and what you do with it.
  ngitung: (night) => [
    ...plate(lookOf('laut', night).bg),
    ...abacusFaceParts({ x: 47, y: 54, size: 29 }),
    { d: oval(77, 24, 17, 17), f: lookOf('koral', night).bg, s: ink, sw: 4, t: '' },
    stroke('M77 16 V32 M69 24 H85', lookOf('koral', night).fg, 6),
  ],
};

export const logoParts = (game: Rules['game'], night: boolean) => logos[game](night);
