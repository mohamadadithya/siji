import { cardArt, type CardFace, type CardSuit } from './cards';

// One card as a standalone SVG file, centered on a square, for the site icon. The page draws
// its cards with Card.svelte; both take their shapes from cardArt.
export function cardSvg(suit: CardSuit, face: CardFace): string {
  const art = cardArt(suit, face);
  const paths = art.parts
    .map(
      (p) =>
        `<path d="${p.d}" transform="${p.t}" fill="${p.f}" stroke="${p.s}" stroke-width="${p.sw}" stroke-linecap="round" stroke-linejoin="round"/>`,
    )
    .join('');
  const text = art.text
    ? `<text x="${art.text.x}" y="${art.text.y}" font-size="${art.text.size}" font-weight="800" font-family="'Baloo 2', sans-serif" text-anchor="${art.text.anchor}" fill="${art.foreground}">${art.text.value}</text>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-22.5 0 145 145"><rect width="100" height="145" rx="13" fill="${art.background}"/>${paths}${text}</svg>`;
}
