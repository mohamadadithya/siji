// Siji card art: the layout of every card. The characters are in snacks.ts, the cloth behind
// them in batik.ts.
// viewBox 0 0 100 145. Font: Baloo 2, weight 800. Card corner: 13% of the width.
import { strings } from '../strings';
import { batik, nightBatik, type Batik } from './batik';
import { abacusParts, snackParts } from './snacks';

export type Suit = 'koral' | 'kunyit' | 'laut' | 'plum';
export type CardSuit = Suit | 'wild' | 'back';
export type CardFace =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'wild'
  | 'wild4'
  | 'dare'
  | 'two'
  | 'any'
  | '';
export type Mood = 'happy' | 'sleepy' | 'surprised';
// `eye` marks the open eyes of a character, so a card can make them blink.
export type Part = { d: string; f: string; s: string; sw: number; t: string; eye?: true };
export type CardArt = {
  background: string;
  foreground: string;
  batik: Batik;
  parts: Part[];
  text: { value: string; x: number; y: number; size: number; anchor: 'start' | 'middle' } | null;
  label: string;
};

const ink = '#23123A';
const looks: Record<Suit, { bg: string; fg: string }> = {
  koral: { bg: '#FF6B57', fg: ink },
  kunyit: { bg: '#FFC83D', fg: ink },
  laut: { bg: '#2B6BE4', fg: '#FFFFFF' },
  plum: { bg: '#5A2A85', fg: '#FFFFFF' },
};

// The night market: deep colors in a neon frame.
const nightLooks: typeof looks = {
  koral: { bg: '#8F1D3A', fg: '#FFFFFF' },
  kunyit: { bg: '#E09A00', fg: ink },
  laut: { bg: '#163A9E', fg: '#FFFFFF' },
  plum: { bg: '#46127D', fg: '#FFFFFF' },
};
const neon: Record<CardSuit, string> = {
  koral: '#FF8AA0',
  kunyit: '#FFE58A',
  laut: '#6FD6FF',
  plum: '#D69BFF',
  wild: '#FF8AD0',
  back: '#4BE3C8',
};
const frame = 'M14 4 H86 Q96 4 96 14 V131 Q96 141 86 141 H14 Q4 141 4 131 V14 Q4 4 14 4 Z';

export const lookOf = (suit: Suit, night: boolean) => (night ? nightLooks : looks)[suit];

// The batik fades out around the number, so the number stays easy to read.
export const calmCorner = { x: 22, y: 24, r: 32 };

const faceText: Partial<Record<CardFace, string>> = {
  draw2: '+2',
  wild4: '+4',
  wild: strings.cards.wild,
  dare: strings.cards.faces.dare,
  two: '2',
  any: '1-10',
};

// Long texts start at the edge of the card; short ones are centered in the corner.
function textPlace(face: CardFace, value: string): Omit<NonNullable<CardArt['text']>, 'value'> {
  if (face === 'wild' || face === 'dare') return { x: 9, y: 31, size: 23, anchor: 'start' };
  if (face === 'any') return { x: 8, y: 33, size: 27, anchor: 'start' };
  if (face === 'wild4' || face === '10') return { x: 9, y: 37.6, size: 35, anchor: 'start' };
  if (value.length > 1) return { x: 24, y: 37.6, size: 35, anchor: 'middle' };
  return { x: 24, y: 40.5, size: 44, anchor: 'middle' };
}

function cardLabel(suit: CardSuit, face: CardFace): string {
  const faceName =
    face === '' ? '' : (strings.cards.faces[face as keyof typeof strings.cards.faces] ?? face);
  if (suit === 'back') return strings.cards.back;
  if (suit === 'wild') return faceName;
  return `${strings.colors[suit]} ${faceName}`;
}

// Where the character sits on a card with one of them.
export const hero = { x: 50, y: 97, size: 33 };

export function cardArt(suit: CardSuit, face: CardFace, night = false): CardArt {
  const icons: Partial<Record<CardFace, [string, string]>> = {
    skip: [
      'M14 52 C20 12 58 12 64 46 M50 38 L64 50 L75 35 M39 52 h0.1',
      'translate(7.5 12) scale(0.42)',
    ],
    reverse: [
      'M14 28 H62 M50 15 L63 28 L50 41 M66 60 H18 M30 47 L17 60 L30 73',
      'translate(9 7.5) scale(0.42)',
    ],
  };
  const look = suit === 'back' || suit === 'wild' ? null : lookOf(suit, night);
  const icon = icons[face];
  const parts = characters(suit, face, night);
  if (night) parts.unshift({ d: frame, f: 'none', s: neon[suit], sw: 2.4, t: '' });
  if (icon && look) parts.push({ d: icon[0], f: 'none', s: look.fg, sw: 10, t: icon[1] });

  const backColor = night ? '#0C2A47' : '#0E7C6B';
  const value = faceText[face] ?? face;
  return {
    background: suit === 'back' ? backColor : (look?.bg ?? ink),
    foreground: look?.fg ?? '#FFFFFF',
    batik: (night ? nightBatik : batik)[suit],
    parts,
    text: suit === 'back' || icon ? null : { value, ...textPlace(face, value) },
    label: cardLabel(suit, face),
  };
}

function characters(suit: CardSuit, face: CardFace, night: boolean): Part[] {
  if (suit === 'back') return snackParts('back', 'happy', { x: 50, y: 72, size: 32 }, night);
  if (face === 'dare') return snackParts('dare', 'happy', { x: 50, y: 90, size: 36 }, night);
  if (face === 'two') {
    return [
      ...snackParts(
        'cenilCool',
        'happy',
        { x: 64, y: 74, size: 24, turn: 'rotate(8 64 74)' },
        night,
      ),
      ...snackParts(
        'cenilWarm',
        'happy',
        { x: 36, y: 111, size: 25, turn: 'rotate(-8 36 111)' },
        night,
      ),
    ];
  }
  if (suit === 'wild') {
    const mood: Mood = face === 'wild4' ? 'surprised' : 'happy';
    const places: [Suit, number, number][] = [
      ['kunyit', 29, 68],
      ['koral', 71, 68],
      ['laut', 29, 111],
      ['plum', 71, 111],
    ];
    return places.flatMap(([each, x, y]) => snackParts(each, mood, { x, y, size: 16 }, night));
  }
  if (face === 'any') {
    return [
      ...snackParts(suit, 'happy', { x: 50, y: 80, size: 26 }, night),
      ...abacusParts({ x: 50, y: 122, size: 27 }),
    ];
  }
  if (face === 'draw2') {
    return [
      ...snackParts(suit, 'surprised', { x: 33, y: 113, size: 20 }, night),
      ...snackParts(suit, 'surprised', { x: 68, y: 81, size: 20 }, night),
    ];
  }
  if (face === 'reverse') {
    const turn = `rotate(180 ${hero.x} ${hero.y - 3})`;
    return snackParts(suit, 'happy', { ...hero, y: hero.y - 3, size: 31, turn }, night);
  }
  return snackParts(suit, face === 'skip' ? 'sleepy' : 'happy', hero, night);
}
