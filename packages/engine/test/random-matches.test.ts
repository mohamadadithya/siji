import * as fc from 'fast-check';
import { test } from 'vitest';
import type { GameState } from '../src/index';
import { check, playersArbitrary, rngArbitrary, rulesArbitrary, runMatch } from './simulation';

const allCards = (state: GameState) => [...state.hands.flat(), ...state.drawPile, ...state.discard];

test('10,000 matches with random options and 2 to 10 players finish without getting stuck, card count is always 108', async () => {
  await fc.assert(
    fc.property(
      rulesArbitrary,
      rngArbitrary,
      fc.nat(),
      playersArbitrary,
      (rules, rngState, seed, players) => {
        runMatch(
          rules,
          rngState,
          seed,
          ({ before, state }) => {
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
            check(
              state.out.filter((out) => !out).length >= 2 || state.phase === 'matchOver',
              'one player left',
            );
            const teams = state.teams?.filter((_, seat) => !state.out[seat]);
            check(
              !teams || new Set(teams).size === 2 || state.phase === 'matchOver',
              'one team left',
            );
            check(
              !state.out[state.turn] || state.phase === 'matchOver',
              'turn on a seat that is out',
            );
          },
          players,
        );
      },
    ),
    { numRuns: 10_000 },
  );
}, 300_000);
