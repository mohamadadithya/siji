import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const tokens = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

const color = (name: string) => {
  const match = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(tokens);
  if (!match?.[1]) throw new Error(`Token --${name} not found`);
  return match[1];
};

// WCAG 2.2 relative luminance and contrast ratio.
function luminance(hex: string) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [light, dark] = [luminance(color(a)), luminance(color(b))].sort((x, y) => y - x);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

const textPairs = [
  ['ink', 'kunyit'],
  ['ink', 'table'],
  ['ink', 'white'],
  ['ink', 'koral'],
  ['ink', 'koral-pale'],
  ['white', 'ink'],
  ['white', 'laut'],
  ['white', 'plum'],
  ['ink-muted', 'white'], // placeholder text
  ['white', 'card-back'], // avatars
  ['ink', 'avatar-pink'],
  ['ink', 'avatar-lime'],
  ['white', 'avatar-brown'],
  ['ink', 'avatar-cyan'],
  ['white', 'avatar-slate'],
  ['ink', 'warung'],
  ['ink', 'cloth'],
  ['ink', 'warung-light'],
  ['white', 'terpal'],
  // The table takes a tint of the active color.
  ['ink', 'table-koral'],
  ['ink', 'table-kunyit'],
  ['ink', 'table-laut'],
  ['ink', 'table-plum'],
  // The night market: writing on the walls, the cloth, and the neon signs.
  ['cloth', 'night'],
  ['cloth', 'night-koral'],
  ['cloth', 'night-kunyit'],
  ['cloth', 'night-laut'],
  ['cloth', 'night-plum'],
  ['ink', 'night-cloth'],
  ['neon', 'night'],
  ['white', 'night-card-koral'],
  ['ink', 'night-card-kunyit'],
  ['white', 'night-card-laut'],
  ['white', 'night-card-plum'],
] as const;

const componentPairs = [
  ['ink-muted', 'table'], // input border
  ['ink-muted', 'white'], // switch track, off
  ['card-back', 'white'], // switch track, on
] as const;

const backgrounds = [
  'koral',
  'kunyit',
  'laut',
  'plum',
  'avatar-pink',
  'avatar-lime',
  'avatar-brown',
  'avatar-cyan',
  'table',
  'table-koral',
  'table-kunyit',
  'table-laut',
  'table-plum',
  'white',
  'ink',
  'warung',
  'cloth',
  'terpal',
  'night',
  'night-koral',
  'night-kunyit',
  'night-laut',
  'night-plum',
  'night-card-koral',
  'night-card-kunyit',
  'night-card-laut',
  'night-card-plum',
  'night-cloth',
] as const;

test.each(textPairs)('text %s on %s reaches 4.5:1', (foreground, background) => {
  expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5);
});

test.each(componentPairs)('component %s next to %s reaches 3:1', (part, background) => {
  expect(contrast(part, background)).toBeGreaterThanOrEqual(3);
});

// The focus ring is ink with a white ring inside, so one of the two stands out on every screen.
test.each(backgrounds)('focus ring stands out on %s at 3:1', (background) => {
  expect(
    Math.max(contrast('ink', background), contrast('white', background)),
  ).toBeGreaterThanOrEqual(3);
});
