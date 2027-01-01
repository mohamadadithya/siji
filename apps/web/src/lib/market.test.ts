import {
  apply,
  cellCount,
  createGame,
  defaultRules,
  marketMoves,
  type GameEvent,
  type Seat,
} from '@siji/engine';
import { expect, test } from 'vitest';
import { strings } from '../strings';
import { cellPlace, marketSide, newsOf } from './market';

const names = ['Kamu', 'Rani', 'Budi'];
const who = (seat: Seat) => names[seat] ?? '';

test('the cells are a closed ring along the edge of the board', () => {
  const places = Array.from({ length: cellCount }, (_, cell) => cellPlace(cell));
  expect(places[0]).toEqual({ row: marketSide, column: 1 });
  expect(new Set(places.map(({ row, column }) => `${row} ${column}`)).size).toBe(cellCount);
  for (const [cell, { row, column }] of places.entries()) {
    expect([row, column].some((at) => at === 1 || at === marketSide)).toBe(true);
    const next = places[(cell + 1) % cellCount] ?? { row: 0, column: 0 };
    expect(Math.abs(next.row - row) + Math.abs(next.column - column)).toBe(1);
  }
});

test('every stall has a name', () => {
  expect(new Set(strings.trading.stalls).size).toBe(16);
});

test('the news tells a whole roll in one sentence', () => {
  const events: GameEvent[] = [
    { type: 'rolledDice', seat: 1, dice: [6, 3] },
    { type: 'walked', seat: 1, from: 21, to: 2 },
    { type: 'paid', from: null, to: 1, amount: 10, reason: 'gate' },
    { type: 'haggled', seat: 1, rent: 24 },
    { type: 'paid', from: 1, to: 0, amount: 1, reason: 'rent' },
  ];
  expect(newsOf(events, who)).toBe(
    'Rani dapat 6 + 3, mampir di Bakwan, lewat gerbang dapat 10, teriak Siji! buat sewa 24, bayar sewa 1 ke Kamu',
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
    if (!result.ok || move.type === 'endTurn' || move.type === 'pass') continue;
    expect(newsOf(result.events, who)).not.toBeNull();
  }
  expect(result.ok).toBe(true);
});
