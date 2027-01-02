import {
  apply,
  cellCount,
  createGame,
  defaultRules,
  isCity,
  marketMoves,
  properties,
  type GameEvent,
  type Seat,
} from '@siji/engine';
import { expect, test } from 'vitest';
import { strings } from '../strings';
import { cellPlace, coinChanges, marketSide, newsOf } from './market';

const names = ['Kamu', 'Rani', 'Budi'];
const who = (seat: Seat) => names[seat] ?? '';

test('the cells are a closed ring along the edge of the board', () => {
  const places = Array.from({ length: cellCount }, (_, cell) => cellPlace(cell));
  // The start at the bottom right, then the jail, the parking lot and the police.
  expect([0, 8, 16, 24].map((cell) => places[cell])).toEqual([
    { row: marketSide, column: marketSide },
    { row: marketSide, column: 1 },
    { row: 1, column: 1 },
    { row: 1, column: marketSide },
  ]);
  expect(new Set(places.map(({ row, column }) => `${row} ${column}`)).size).toBe(cellCount);
  for (const [cell, { row, column }] of places.entries()) {
    expect([row, column].some((at) => at === 1 || at === marketSide)).toBe(true);
    const next = places[(cell + 1) % cellCount] ?? { row: 0, column: 0 };
    expect(Math.abs(next.row - row) + Math.abs(next.column - column)).toBe(1);
  }
});

test('every property has a name, and every city a landmark', () => {
  expect(new Set(strings.trading.properties).size).toBe(properties.length);
  const cities = properties.filter((_, property) => isCity(property));
  expect(new Set(strings.trading.landmarks.map(({ name }) => name)).size).toBe(cities.length);
});

test('the news tells a whole roll in one sentence', () => {
  const events: GameEvent[] = [
    { type: 'rolledDice', seat: 1, dice: [6, 3] },
    { type: 'walked', seat: 1, from: 25, to: 2 },
    { type: 'paid', from: null, to: 1, amount: 15, reason: 'gate' },
    { type: 'haggled', seat: 1, rent: 24 },
    { type: 'paid', from: 1, to: 0, amount: 1, reason: 'rent' },
  ];
  expect(newsOf(events, who)).toBe(
    'Rani dapat 6 + 3, mampir di Bukittinggi, gajian Rp1,5\u00a0M, teriak Siji! buat sewa Rp2,4\u00a0M, bayar sewa Rp100\u00a0jt ke Kamu',
  );
  expect(newsOf([{ type: 'roundStarted', round: 1, turn: 0 }], who)).toBeNull();
});

test('nothing that changes the market goes untold', () => {
  const start = createGame({ ...defaultRules, game: 'juragan' }, [1, 2, 3, 4], 3);
  let result = apply(start, 0, { type: 'nextRound' });
  for (let step = 0; result.ok && result.state.phase !== 'matchOver'; step++) {
    const { state } = result;
    const moves = state.market ? marketMoves(state.market, state.phase, state.turn) : [];
    const move = moves[(step * 7) % moves.length] ?? { type: 'roll' };
    result = apply(state, state.turn, move);
    // Owing rent without any coins changes nothing yet.
    if (!result.ok || result.events.length === 0) continue;
    if (move.type === 'endTurn' || move.type === 'pass') continue;
    expect(newsOf(result.events, who)).not.toBeNull();
  }
  expect(result.ok).toBe(true);
});

test('the news tells who takes over from a bankrupt player', () => {
  const broke = { type: 'bankrupt', seat: 1, amount: 3 } as const;
  expect(newsOf([{ ...broke, to: 0 }], who)).toBe('Rani bangkrut! Semua asetnya jatuh ke Kamu');
  expect(newsOf([{ ...broke, to: null }], who)).toBe(
    'Rani bangkrut! Asetnya dijual lagi sama bank',
  );
});

test('the coin changes add up per player, and an even one is left out', () => {
  const events: GameEvent[] = [
    { type: 'paid', from: null, to: 1, amount: 10, reason: 'gate' },
    { type: 'paid', from: 1, to: 0, amount: 8, reason: 'rent' },
    { type: 'paid', from: 2, to: null, amount: 5, reason: 'tax' },
    { type: 'paid', from: null, to: 2, amount: 5, reason: 'card' },
  ];
  expect([...coinChanges(events)]).toEqual([
    [1, 2],
    [0, 8],
  ]);
});
