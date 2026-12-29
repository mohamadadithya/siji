// Gambar kartu Siji. Satu-satunya sumber bentuk kartu dan tokoh.
// viewBox 0 0 100 145. Huruf: Baloo 2, berat 800. Sudut kartu: 13% dari lebar.

export type Suit = 'koral' | 'kunyit' | 'laut' | 'plum';
export type CardSuit = Suit | 'liar' | 'belakang';
export type CardFace =
  | '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
  | 'lewati' | 'balik' | '+2' | 'liar' | '+4' | '';
export type Mood = 'senang' | 'tidur' | 'kaget';
export type Part = { d: string; f: string; s: string; sw: number; t: string };
export type CardArt = {
  background: string;
  foreground: string;
  parts: Part[];
  text: { value: string; x: number; y: number; size: number; anchor: 'start' | 'middle' } | null;
  label: string;
};

const ink = '#23123A';
export const looks: Record<Suit, { name: string; bg: string; tone: string; fg: string }> = {
  koral: { name: 'Koral', bg: '#FF6B57', tone: '#FF9484', fg: ink },
  kunyit: { name: 'Kunyit', bg: '#FFC83D', tone: '#FFE08E', fg: ink },
  laut: { name: 'Laut', bg: '#2B6BE4', tone: '#5C90F2', fg: '#FFFFFF' },
  plum: { name: 'Plum', bg: '#5A2A85', tone: '#7D4BAB', fg: '#FFFFFF' },
};

export function cardArt(suit: CardSuit, face: CardFace): CardArt {
  const parts: Part[] = [];
  const add = (d: string, f: string | null, s?: string | null, sw?: number, t?: string) => parts.push({ d, f: f || 'none', s: s || 'none', sw: sw || 0, t: t || 'translate(0 0)' });
  const oval = (x: number, y: number, rx: number, ry: number) => `M${x - rx} ${y} a${rx} ${ry} 0 1 0 ${rx * 2} 0 a${rx} ${ry} 0 1 0 ${-rx * 2} 0 Z`;
  const shape = (s: Suit, x: number, y: number, r: number, f: string, t?: string) => {
    if (s === 'koral') add(`M${x} ${y - r} L${x + r * 1.08} ${y + r * 0.82} H${x - r * 1.08} Z`, f, f, r * 0.22, t);
    else if (s === 'kunyit') add(oval(x, y, r, r), f, null, 0, t);
    else if (s === 'laut') add(`M${x - r * 0.84} ${y - r * 0.84} h${r * 1.68} v${r * 1.68} h${-r * 1.68} Z`, f, f, r * 0.14, t);
    else add(`M${x} ${y - r * 1.1} L${x + r * 1.1} ${y} L${x} ${y + r * 1.1} L${x - r * 1.1} ${y} Z`, f, f, r * 0.2, t);
  };
  // Tokoh = bentuk warna + wajah. mood: senang, tidur, kaget
  const hero = (s: Suit, x: number, y: number, size: number, mood: Mood, f: string, t?: string) => {
    shape(s, x, y, size, f, t);
    const r = size * (s === 'koral' || s === 'plum' ? 0.8 : 1);
    const ey = y + (s === 'koral' ? size * 0.18 : -size * 0.12);
    [-1, 1].forEach((e) => {
      const ex = x + e * r * 0.36;
      if (mood === 'tidur') add(`M${ex - r * 0.17} ${ey} q${r * 0.17} ${r * 0.2} ${r * 0.34} 0`, null, ink, r * 0.11, t);
      else {
        add(oval(ex, ey, r * 0.23, r * 0.23), '#FFFFFF', null, 0, t);
        add(oval(ex + r * 0.05, ey + r * 0.04, r * 0.12, r * 0.12), ink, null, 0, t);
      }
    });
    const my = ey + r * 0.42;
    if (mood === 'kaget') add(oval(x, my, r * 0.14, r * 0.18), ink, null, 0, t);
    else if (mood === 'tidur') add(`M${x - r * 0.1} ${my} h${r * 0.2}`, null, ink, r * 0.11, t);
    else add(`M${x - r * 0.24} ${my - r * 0.06} q${r * 0.24} ${r * 0.34} ${r * 0.48} 0 Z`, ink, null, 0, t);
  };
  const icons: Partial<Record<CardFace, [string, string]>> = {
    lewati: ['M14 52 C20 12 58 12 64 46 M50 38 L64 50 L75 35 M39 52 h0.1', 'translate(7.5 12) scale(0.42)'],
    balik: ['M14 28 H62 M50 15 L63 28 L50 41 M66 60 H18 M30 47 L17 60 L30 73', 'translate(9 7.5) scale(0.42)'],
  };
  const l = suit === 'belakang' || suit === 'liar' ? null : looks[suit];
  const back = suit === 'belakang';
  const wild = suit === 'liar';
  if (back) hero('kunyit', 50, 72, 34, 'senang', '#2FA491');
  else if (wild) {
    const mood: Mood = face === '+4' ? 'kaget' : 'senang';
    const group: [Suit, number, number, string][] = [['kunyit', 29, 67, '#FFC83D'], ['koral', 71, 67, '#FF6B57'], ['laut', 29, 109, '#2B6BE4'], ['plum', 71, 109, '#9A68CC']];
    group.forEach(([s, x, y, f]) => hero(s, x, y, 18, mood, f));
  } else if (l) {
    if (face === '+2') { hero(suit, 34, 112, 22, 'kaget', l.tone); hero(suit, 69, 82, 22, 'kaget', l.tone); }
    else if (face === 'balik') hero(suit, 50, 93, 35, 'senang', l.tone, 'rotate(180 50 93)');
    else hero(suit, 50, 95, 37, face === 'lewati' ? 'tidur' : 'senang', l.tone);
    const icon = icons[face];
    if (icon) add(icon[0], null, l.fg, 10, icon[1]);
  }
  const value = face === 'liar' ? 'Liar' : face;
  const hasText = !back && !icons[face];
  return {
    background: back ? '#0E7C6B' : l ? l.bg : ink,
    foreground: l ? l.fg : '#FFFFFF',
    parts,
    text: hasText
      ? {
          value,
          x: wild ? 9 : 24,
          y: value === 'Liar' ? 31 : value.length > 1 ? 37.6 : 40.5,
          size: value === 'Liar' ? 23 : value.length > 1 ? 35 : 44,
          anchor: wild ? 'start' : 'middle',
        }
      : null,
    label: back ? 'Kartu tertutup' : l ? `${l.name} ${face}` : face === '+4' ? 'Liar +4' : 'Liar',
  };
}
