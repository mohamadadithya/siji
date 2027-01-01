import {
  apply,
  createGame,
  defaultRules,
  seatLimit,
  viewFor,
  type GameState,
  type Seat,
} from '@siji/engine';
import { describe, expect, test } from 'vitest';
import { chooseMove } from '../src/index';
import { seeded, strength } from './play';

const games = ['siji', 'ngitung', 'nolak', 'sijido', 'juragan'] as const;

describe.each(games)('%s', (game) => {
  const rules = { ...defaultRules, game };

  test.each([2, 4, 10].filter((players) => players <= seatLimit(rules)))(
    'the levels differ in strength with %i players',
    (players) => {
      const against = (one: 'normal' | 'hard') => strength(rules, one, 'easy', players, 2_000);
      const [normal, hard] = [against('normal'), against('hard')];
      // With two players Siji Juragan leaves the most to the dice: 1.31 over 12,000 matches.
      expect(hard).toBeGreaterThan(game === 'juragan' && players === 2 ? 1.2 : 1.3);
      expect(normal).toBeGreaterThan(1.05);
      expect(normal).toBeLessThan(hard);
    },
    60_000,
  );

  test('a bot does the same whatever the hidden cards are', () => {
    const random = seeded(3);
    const start = apply(createGame(rules, [1, 2, 3, 4], 4), 0, { type: 'nextRound' });
    if (!start.ok) throw new Error(start.code);
    let state = start.state;
    for (let turn = 0; turn < 20 && state.phase !== 'matchOver'; turn++) {
      const [seat, seed] = [state.turn, Math.floor(random() * 1e9)];
      const move = (from: GameState) => chooseMove(viewFor(from, seat), 'hard', seeded(seed));
      expect(move(hide(state, seat, random))).toEqual(move(state));
      const next = apply(state, seat, move(state));
      if (!next.ok) throw new Error(next.code);
      state = next.state;
    }
  });
});

// The same table with every card this player cannot see dealt again.
function hide(state: GameState, seat: Seat, random: () => number): GameState {
  const others = state.hands.filter((_, other) => other !== seat).flat();
  const unseen = [...others, ...state.drawPile, ...state.aside]
    .map((card) => ({ card, order: random() }))
    .sort((one, other) => one.order - other.order)
    .map(({ card }) => card);
  const deal = (count: number) => unseen.splice(0, count);
  return {
    ...state,
    hands: state.hands.map((hand, other) => (other === seat ? hand : deal(hand.length))),
    aside: deal(state.aside.length),
    drawPile: deal(state.drawPile.length),
  };
}
