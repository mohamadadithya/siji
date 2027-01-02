import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { apply, spectatorView, viewFor } from '../src/index';
import type { GameState, Seat } from '../src/index';
import { ok, table } from './helpers';
import {
  check,
  playersArbitrary,
  quotedTokens,
  rngArbitrary,
  rulesArbitrary,
  runMatch,
} from './simulation';

// Other players' cards may only show through `revealed` once the round or match is over.
function expectNoSecrets(state: GameState, seat: Seat) {
  const { revealed, ...view } = viewFor(state, seat);
  const others = state.hands.map((hand, other) => (other === seat ? [] : hand));
  const finished = state.phase === 'roundOver' || state.phase === 'matchOver';
  const visible = quotedTokens(view);
  for (const card of [...others.flat(), ...state.drawPile, ...state.aside]) {
    check(!visible.has(card.id), `Card ${card.id} leaked to seat ${seat}`);
  }
  check(!visible.has('bluff') && !visible.has('rngState'), 'bluff or rngState leaked');
  check(!visible.has('votes') && !visible.has('daresSeen'), 'votes leaked');
  const expected = JSON.stringify(finished ? others : null);
  check(JSON.stringify(revealed) === expected, 'wrong revealed');
}

// A spectator sees no card in anyone's hand until the round or match is over, then all of them.
function expectNoSecretsForSpectator(state: GameState) {
  const { revealed, ...view } = spectatorView(state);
  const finished = state.phase === 'roundOver' || state.phase === 'matchOver';
  const visible = quotedTokens(view);
  for (const card of [...state.hands.flat(), ...state.drawPile, ...state.aside]) {
    check(!visible.has(card.id), `Card ${card.id} leaked to a spectator`);
  }
  check(!visible.has('bluff'), 'bluff leaked to a spectator');
  check(!visible.has('rngState'), 'rngState leaked to a spectator');
  check(!visible.has('votes') && !visible.has('daresSeen'), 'votes leaked to a spectator');
  check(
    JSON.stringify(revealed) === JSON.stringify(finished ? state.hands : null),
    'wrong revealed',
  );
}

// The payments of earlier steps were checked when they were new. Reading all of them again after
// every step of a long match takes minutes.
function withNewPayments(state: GameState, count: number): GameState {
  const { market } = state;
  if (!market) return state;
  return { ...state, market: { ...market, ledger: market.ledger.slice(-count - 1) } };
}

describe('PlayerView', () => {
  test('contains own hand, opponent card count, top card, active color, and turn', () => {
    const state = table({
      hands: [['laut-1-a', 'koral-2-a'], ['plum-3-a']],
      top: 'laut-7-a',
      drawPile: ['kunyit-1-a', 'kunyit-2-a'],
    });
    const view = viewFor(state, 0);
    expect(view.seat).toBe(0);
    expect(view.hand).toEqual(state.hands[0]);
    expect(view.handCounts).toEqual([2, 1]);
    expect(view.drawCount).toBe(2);
    expect(view.topCard?.id).toBe('laut-7-a');
    expect(view.activeColor).toBe('laut');
    expect(view.turn).toBe(0);
  });

  test('has no bluff while a +4 awaits a challenge', () => {
    const state = ok(
      apply(
        table({
          rules: { challenge: true },
          hands: [['wild4-a', 'laut-1-a'], ['laut-2-a']],
          top: 'laut-7-a',
          drawPile: ['kunyit-1-a', 'kunyit-2-a', 'kunyit-3-a', 'kunyit-4-a'],
        }),
        0,
        { type: 'play', cardId: 'wild4-a', color: 'plum' },
      ),
    );
    expect(viewFor(state, 1).pending).toEqual({
      kind: 'wild4',
      total: 4,
      from: 0,
      canChallenge: true,
    });
    for (const seat of [0, 1] as const) expectNoSecrets(state, seat);
  });

  test("opponent's drawn card is not visible", () => {
    const state = ok(
      apply(
        table({ hands: [['koral-1-a'], ['laut-2-a']], top: 'laut-7-a', drawPile: ['laut-3-a'] }),
        0,
        { type: 'draw' },
      ),
    );
    expect(viewFor(state, 0).drawnCardId).toBe('laut-3-a');
    expect(viewFor(state, 1).drawnCardId).toBeNull();
  });

  test("opponent's remaining cards are revealed when the round is over", () => {
    const state = ok(
      apply(table({ hands: [['laut-1-a'], ['plum-3-a', 'wild-a']], top: 'laut-7-a' }), 0, {
        type: 'play',
        cardId: 'laut-1-a',
      }),
    );
    expect(viewFor(state, 0).revealed?.[1]?.map((c) => c.id)).toEqual(['plum-3-a', 'wild-a']);
    expect(viewFor(state, 1).revealed).toEqual([[], []]);
  });

  test('random matches: views and events never leak secret cards', async () => {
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
            ({ state: after, events }) => {
              const state = withNewPayments(after, events.length);
              state.hands.forEach((_, seat) => expectNoSecrets(state, seat as Seat));
              expectNoSecretsForSpectator(state);
              const announced = quotedTokens(events);
              for (const card of [...state.hands.flat(), ...state.drawPile, ...state.aside]) {
                check(!announced.has(card.id), `Events leaked ${card.id}`);
              }
            },
            players,
          );
        },
      ),
      { numRuns: 1_000 },
    );
  }, 300_000);
});

describe('SpectatorView', () => {
  test('has card counts, the table and scores, but no hand and no seat', () => {
    const state = table({
      hands: [['laut-1-a', 'koral-2-a'], ['plum-3-a'], ['kunyit-4-a']],
      top: 'laut-7-a',
      drawPile: ['kunyit-1-a', 'kunyit-2-a'],
    });
    const view = spectatorView(state);
    expect(view.handCounts).toEqual([2, 1, 1]);
    expect(view.topCard?.id).toBe('laut-7-a');
    expect(view.drawCount).toBe(2);
    expect(view.turn).toBe(0);
    expect(view.revealed).toBeNull();
    expect(view).not.toHaveProperty('hand');
    expect(view).not.toHaveProperty('seat');
    expect(view).not.toHaveProperty('drawnCardId');
    expectNoSecretsForSpectator(state);
  });

  test('a drawn card stays hidden', () => {
    const state = ok(
      apply(
        table({ hands: [['koral-1-a'], ['laut-2-a']], top: 'laut-7-a', drawPile: ['laut-3-a'] }),
        0,
        { type: 'draw' },
      ),
    );
    expectNoSecretsForSpectator(state);
  });

  test("every player's remaining cards are revealed when the round is over", () => {
    const state = ok(
      apply(table({ hands: [['laut-1-a'], ['plum-3-a', 'wild-a']], top: 'laut-7-a' }), 0, {
        type: 'play',
        cardId: 'laut-1-a',
      }),
    );
    expect(spectatorView(state).revealed?.map((hand) => hand.map((c) => c.id))).toEqual([
      [],
      ['plum-3-a', 'wild-a'],
    ]);
  });
});
