import type { Card, GameEvent } from '@siji/engine';
import { describe, expect, test } from 'vitest';
import { cuesFor } from './cues';

const card = (face: Card['face'], color: Card['color'] = 'laut'): Card => ({
  id: 'x',
  color,
  face,
});
const played = (seat: 0 | 1, face: Card['face'], color: Card['color'] = 'laut'): GameEvent => ({
  type: 'played',
  seat,
  card: card(face, color),
  color: color ?? 'koral',
});

describe('cues for player 0', () => {
  test('a played card claps, and a new color adds a tone', () => {
    expect(cuesFor([played(1, { kind: 'number', value: 7 })], 0, 'laut')).toEqual(['play']);
    expect(cuesFor([played(1, { kind: 'number', value: 7 })], 0, 'koral')).toEqual([
      'play',
      'color',
    ]);
  });

  test('a +2 or +4 from the opponent hits, one from me does not', () => {
    expect(cuesFor([played(1, { kind: 'draw2' })], 0, 'laut')).toEqual(['play', 'hit']);
    expect(cuesFor([played(0, { kind: 'wild4' }, null)], 0, 'koral')).toEqual(['play']);
  });

  test('drawing, saying Siji and winning each have a cue', () => {
    expect(cuesFor([{ type: 'drew', seat: 1, count: 2 }], 0, 'laut')).toEqual(['draw']);
    expect(cuesFor([{ type: 'called', seat: 1 }], 0, 'laut')).toEqual(['call']);
    expect(cuesFor([{ type: 'roundOver', winner: 0, points: 12 }], 0, 'laut')).toEqual(['win']);
    expect(cuesFor([{ type: 'roundOver', winner: 1, points: 12 }], 0, 'laut')).toEqual([]);
  });

  test('each cue is given once per update', () => {
    const drew: GameEvent = { type: 'drew', seat: 0, count: 1 };
    expect(cuesFor([drew, drew], 0, 'laut')).toEqual(['draw']);
  });
});
