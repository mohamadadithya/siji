import * as fc from 'fast-check';
import { test } from 'vitest';
import type { GameState } from '../src/index';
import { check, rngArbitrary, rulesArbitrary, runMatch } from './simulation';

const allCards = (state: GameState) => [
  ...state.hands[0],
  ...state.hands[1],
  ...state.drawPile,
  ...state.discard,
];

test('10,000 matches with random options finish without getting stuck, card count is always 108', async () => {
  await fc.assert(
    fc.property(rulesArbitrary, rngArbitrary, fc.nat(), (rules, rngState, seed) => {
      runMatch(rules, rngState, seed, ({ before, state }) => {
        const cards = allCards(state);
        check(cards.length === 108, `Card count ${cards.length}`);
        check(new Set(cards.map((c) => c.id)).size === 108, 'Duplicate card');
        check(state.rev >= before.rev, 'rev went backwards');
        check(
          state.drawnCardId === null || [state.phase, state.pausedFrom].includes('drawn'),
          `drawnCardId in phase ${state.phase}`,
        );
        check(
          state.pending === null || [state.phase, state.pausedFrom].includes('respond'),
          `pending in phase ${state.phase}`,
        );
      });
    }),
    { numRuns: 10_000 },
  );
}, 300_000);
