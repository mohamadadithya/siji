import type { Card, GameEvent, PaymentReason } from '@siji/engine';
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

  test('a +2 or +4 hits only the player who draws or must answer it', () => {
    const drewTwo: GameEvent = { type: 'drew', seat: 0, count: 2 };
    expect(cuesFor([played(1, { kind: 'draw2' }), drewTwo], 0, 'laut')).toEqual([
      'play',
      'hit',
      'draw',
    ]);
    expect(cuesFor([played(1, { kind: 'draw2' })], 0, 'laut', true)).toEqual(['play', 'hit']);
    expect(cuesFor([played(1, { kind: 'draw2' })], 0, 'laut')).toEqual(['play']);
    expect(cuesFor([played(0, { kind: 'wild4' }, null)], 0, 'koral', true)).toEqual(['play']);
  });

  test('drawing, saying Siji, winning and losing each have a cue', () => {
    expect(cuesFor([{ type: 'drew', seat: 1, count: 2 }], 0, 'laut')).toEqual(['draw']);
    expect(cuesFor([{ type: 'called', seat: 1 }], 0, 'laut')).toEqual(['call']);
    // The player who says it already hears their own voice from the button.
    expect(cuesFor([{ type: 'called', seat: 0 }], 0, 'laut')).toEqual([]);
    expect(cuesFor([{ type: 'roundOver', winner: 0, points: 12 }], 0, 'laut')).toEqual(['win']);
    expect(cuesFor([{ type: 'roundOver', winner: 1, points: 12 }], 0, 'laut')).toEqual(['lose']);
  });

  test('a roll rattles, and one that moves nothing says so', () => {
    expect(cuesFor([{ type: 'rolled', seat: 1, die: 4, stuck: false }], 0, 'laut')).toEqual([
      'roll',
    ]);
    expect(cuesFor([{ type: 'rolled', seat: 1, die: 4, stuck: true }], 0, 'laut')).toEqual([
      'roll',
      'stuck',
    ]);
    expect(cuesFor([{ type: 'madeOne', seat: 1, die: 4 }], 0, 'laut')).toEqual(['roll', 'call']);
    expect(cuesFor([{ type: 'madeOne', seat: 0, die: 4 }], 0, 'laut')).toEqual(['roll']);
  });

  test('at the market every payment sounds like what it is for', () => {
    const paid = (from: 0 | 1 | null, to: 0 | 1 | null, reason: PaymentReason): GameEvent => ({
      type: 'paid',
      from,
      to,
      amount: 5,
      reason,
    });
    const cueOf = (event: GameEvent) => cuesFor([event], 0, 'laut');
    expect(cueOf(paid(null, 1, 'card'))).toEqual(['earn']);
    // The table sounds these once the pawn is at the gate.
    expect(cueOf(paid(null, 1, 'gate'))).toEqual([]);
    expect(cueOf(paid(1, 0, 'rent'))).toEqual(['earn']);
    expect(cueOf(paid(0, 1, 'rent'))).toEqual(['pay']);
    expect(cueOf(paid(0, null, 'tax'))).toEqual(['pay']);
    expect(cueOf(paid(0, null, 'purchase'))).toEqual(['buy']);
    expect(cueOf(paid(0, null, 'building'))).toEqual(['build']);
    expect(cueOf(paid(0, 1, 'swap'))).toEqual([]);
    expect(cueOf({ type: 'answered', seat: 1, accept: true })).toEqual(['bonus']);
    expect(cueOf({ type: 'haggled', seat: 1, rent: 30 })).toEqual(['call']);
    expect(cueOf({ type: 'haggled', seat: 0, rent: 30 })).toEqual([]);
  });

  test('a round won by a teammate is a win', () => {
    const over: GameEvent = { type: 'roundOver', winner: 2, points: 12 };
    expect(cuesFor([over], 0, 'laut', false, [0, 1, 0, 1])).toEqual(['win']);
    expect(cuesFor([over], 1, 'laut', false, [0, 1, 0, 1])).toEqual(['lose']);
  });

  test('the end of the match also stamps the bill', () => {
    expect(cuesFor([{ type: 'matchOver', winner: 0 }], 0, 'laut')).toEqual(['stamp', 'win']);
  });

  test('a dare drums for everyone, and the dared player gets a cue of their own', () => {
    const dared = (seat: 0 | 1): GameEvent => ({ type: 'dared', seat, from: 2, challenge: 3 });
    expect(cuesFor([played(1, { kind: 'dare' }, null), dared(1)], 0, 'koral')).toEqual([
      'play',
      'dare',
    ]);
    expect(cuesFor([dared(0)], 0, 'koral')).toEqual(['dared']);
  });

  test('a match knocks, one color rings, and it hits only the player who draws for it', () => {
    const matched = (sameColor: boolean, count: 1 | 2): GameEvent => ({
      type: 'matched',
      seat: 1,
      target: card({ kind: 'number', value: 7 }),
      cards: Array.from({ length: count }, () => card({ kind: 'number', value: 7 })),
      sameColor,
    });
    const drew = (seat: 0 | 2): GameEvent => ({ type: 'drew', seat, count: 1 });
    expect(cuesFor([matched(false, 2)], 0, 'laut')).toEqual(['match']);
    expect(cuesFor([matched(true, 1)], 0, 'laut')).toEqual(['match', 'bonus']);
    expect(cuesFor([matched(true, 2), drew(0)], 0, 'laut')).toEqual([
      'match',
      'bonus',
      'hit',
      'draw',
    ]);
    expect(cuesFor([matched(true, 2), drew(2)], 0, 'laut')).toEqual(['match', 'bonus', 'draw']);
  });

  test('a card put on the shelf claps, and new cards on it swish', () => {
    const seven = card({ kind: 'number', value: 7 });
    expect(cuesFor([{ type: 'placed', seat: 1, card: seven }], 0, 'laut')).toEqual(['play']);
    expect(cuesFor([{ type: 'shelfFilled', cards: [seven] }], 0, 'laut')).toEqual(['draw']);
  });

  test('the verdict of a dare sounds the same for everyone', () => {
    const judged = (success: boolean): GameEvent => ({
      type: 'judged',
      seat: 1,
      success,
      yes: 1,
      no: 0,
    });
    expect(cuesFor([judged(true)], 0, 'laut')).toEqual(['success']);
    expect(cuesFor([judged(false)], 0, 'laut')).toEqual(['fail']);
  });

  test('each cue is given once per update', () => {
    const drew: GameEvent = { type: 'drew', seat: 0, count: 1 };
    expect(cuesFor([drew, drew], 0, 'laut')).toEqual(['draw']);
  });
});
