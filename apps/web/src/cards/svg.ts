import { calmCorner, cardArt, type CardFace, type CardSuit } from './cards';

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
  const { width, height, art: tile } = art.batik;
  const calm = `<circle cx="${calmCorner.x}" cy="${calmCorner.y}" r="${calmCorner.r}" fill="url(#calm-${suit})"/>`;
  const cloth =
    `<defs><pattern id="batik-${suit}" width="${width}" height="${height}" patternUnits="userSpaceOnUse">${tile}</pattern>` +
    `<radialGradient id="calm-${suit}"><stop offset=".78" stop-color="${art.background}"/><stop offset="1" stop-color="${art.background}" stop-opacity="0"/></radialGradient>` +
    `<clipPath id="card"><rect width="100" height="145" rx="13"/></clipPath></defs>` +
    `<g clip-path="url(#card)"><path d="M0 0h100v145H0Z" fill="${art.background}"/><path d="M0 0h100v145H0Z" fill="url(#batik-${suit})"/>` +
    `${suit === 'back' ? '' : calm}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-22.5 0 145 145">${cloth}${paths}${text}</svg>`;
}
