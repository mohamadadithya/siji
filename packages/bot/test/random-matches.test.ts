import { defaultRules, seatLimit, type Rules } from '@siji/engine';
import { expect, test } from 'vitest';
import { levels } from '../src/index';
import { pickOne } from '../src/random';
import { playMatch, seeded } from './play';

const games = ['siji', 'ngitung', 'nolak', 'sijido', 'juragan'] as const;

function randomRules(random: () => number): Rules {
  const chance = () => random() < 0.5;
  const pick = <T>(items: readonly [T, ...T[]]) => pickOne(items, random) ?? items[0];
  return {
    ...defaultRules,
    game: pick(games),
    match: pick(['one', 'bestOf3', 'points']),
    pointsTarget: 200,
    board: pick(['near', 'middle', 'far']),
    handSize: pick([5, 7, 10]),
    stack: chance(),
    wild4OnDraw2: chance(),
    challenge: chance(),
    drawUntil: chance(),
    sevenZero: chance(),
    callPenalty: pick([2, 4]),
  };
}

// In parts, because each part gets its own time limit.
test.each([1, 2, 3, 4])(
  '2,500 matches of bots only end, without a refused move (%i)',
  (part) => {
    const random = seeded(part);
    for (let seed = part * 2_500; seed < (part + 1) * 2_500; seed++) {
      const rules = randomRules(random);
      const players = 2 + Math.floor(random() * (seatLimit(rules) - 1));
      const bots = Array.from({ length: players }, () => pickOne(levels, random) ?? 'easy');
      expect(playMatch(rules, bots, seed).winner).not.toBeNull();
    }
  },
  120_000,
);
