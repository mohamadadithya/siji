import {
  apply,
  createGame,
  defaultRules,
  viewFor,
  type GameState,
  type Rules,
  type Seat,
} from '@siji/engine';
import { describe, expect, test } from 'vitest';
import { chooseMove, levels } from '../src/index';
import { pickOne } from '../src/random';
import { playMatch, seeded, strength } from './play';

const games = ['siji', 'ngitung', 'nolak'] as const;

function randomRules(random: () => number): Rules {
  const chance = () => random() < 0.5;
  const pick = <T>(items: readonly [T, ...T[]]) => pickOne(items, random) ?? items[0];
  return {
    ...defaultRules,
    game: pick(games),
    match: pick(['one', 'bestOf3', 'points']),
    pointsTarget: 200,
    handSize: pick([5, 7, 10]),
    stack: chance(),
    wild4OnDraw2: chance(),
    challenge: chance(),
    drawUntil: chance(),
    sevenZero: chance(),
    callPenalty: pick([2, 4]),
  };
}

test('10,000 matches of bots only end, without a move the engine refuses', () => {
  const random = seeded(1);
  for (let seed = 0; seed < 10_000; seed++) {
    const players = 2 + Math.floor(random() * 9);
    const bots = Array.from({ length: players }, () => pickOne(levels, random) ?? 'easy');
    expect(playMatch(randomRules(random), bots, seed).winner).not.toBeNull();
  }
}, 120_000);

describe.each(games)('%s', (game) => {
  const rules = { ...defaultRules, game };

  test.each([2, 4, 10])('the levels differ in strength with %i players', (players) => {
    const against = (one: 'normal' | 'hard') => strength(rules, one, 'easy', players, 3_000);
    const [normal, hard] = [against('normal'), against('hard')];
    expect(hard).toBeGreaterThan(1.3);
    expect(normal).toBeGreaterThan(1.05);
    expect(normal).toBeLessThan(hard);
  });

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
