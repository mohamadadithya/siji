import { describe, expect, test } from 'vitest';
import { apply, cardPoints, createGame, defaultRules, viewFor } from '../src/index';
import type { GameState } from '../src/index';
import { card, ids, ok, play, table } from './helpers';

const allCards = (state: GameState) => [...state.hands.flat(), ...state.drawPile, ...state.discard];
const filler = ['plum-1-a', 'plum-2-a', 'plum-3-a', 'plum-4-a', 'plum-5-a', 'plum-6-a'];

describe('turn order with three and four players', () => {
  test('a plain card passes the turn to the next seat, and back round to the first', () => {
    const state = table({
      hands: [
        ['laut-1-a', 'laut-9-a'],
        ['laut-2-a', 'laut-9-b'],
        ['laut-3-a', 'koral-9-a'],
      ],
      top: 'laut-7-a',
    });
    const next = play(state, [
      [0, { type: 'play', cardId: 'laut-1-a' }],
      [1, { type: 'play', cardId: 'laut-2-a' }],
      [2, { type: 'play', cardId: 'laut-3-a' }],
    ]);
    expect(next.turn).toBe(0);
  });

  test('skip: the next player loses the turn', () => {
    const state = table({
      hands: [['laut-skip-a', 'laut-1-a'], ['laut-2-a'], ['laut-3-a']],
      top: 'laut-7-a',
    });
    expect(ok(apply(state, 0, { type: 'play', cardId: 'laut-skip-a' })).turn).toBe(2);
  });

  test('reverse: the direction flips and the turn goes back the other way', () => {
    const state = table({
      hands: [
        ['laut-reverse-a', 'laut-1-a'],
        ['laut-2-a', 'laut-4-a'],
        ['laut-3-a', 'laut-5-a'],
      ],
      top: 'laut-7-a',
    });
    const reversed = ok(apply(state, 0, { type: 'play', cardId: 'laut-reverse-a' }));
    expect(reversed.direction).toBe(-1);
    expect(reversed.turn).toBe(2);
    expect(ok(apply(reversed, 2, { type: 'play', cardId: 'laut-3-a' })).turn).toBe(1);
  });

  test('a seat that is out is passed over', () => {
    const state = table({
      hands: [['laut-1-a', 'laut-9-a'], [], ['laut-3-a']],
      out: [false, true, false],
      top: 'laut-7-a',
    });
    expect(ok(apply(state, 0, { type: 'play', cardId: 'laut-1-a' })).turn).toBe(2);
  });

  test('reverse with two players left out of three acts as skip', () => {
    const state = table({
      hands: [['laut-reverse-a', 'laut-1-a'], [], ['laut-3-a']],
      out: [false, true, false],
      top: 'laut-7-a',
    });
    expect(ok(apply(state, 0, { type: 'play', cardId: 'laut-reverse-a' })).turn).toBe(0);
  });
});

describe('+2 and +4 with three players', () => {
  test('+2 without stacking: the next player draws 2 and is skipped', () => {
    const state = table({
      hands: [['laut-draw2-a', 'laut-1-a'], ['koral-2-a'], ['koral-3-a']],
      top: 'laut-7-a',
      drawPile: filler,
    });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'laut-draw2-a' }));
    expect(next.hands[1]).toHaveLength(3);
    expect(next.turn).toBe(2);
  });

  test('stacked +2 goes on round the table; whoever accepts draws all and is skipped', () => {
    const state = table({
      hands: [
        ['laut-draw2-a', 'laut-1-a'],
        ['koral-draw2-a', 'koral-1-a'],
        ['koral-3-a', 'koral-4-a'],
      ],
      top: 'laut-7-a',
      drawPile: filler,
      rules: { stack: true },
    });
    const stacked = play(state, [
      [0, { type: 'play', cardId: 'laut-draw2-a' }],
      [1, { type: 'play', cardId: 'koral-draw2-a' }],
    ]);
    expect(stacked.turn).toBe(2);
    expect(stacked.pending).toMatchObject({ total: 4, from: 1 });
    const accepted = ok(apply(stacked, 2, { type: 'accept' }));
    expect(accepted.hands[2]).toHaveLength(6);
    expect(accepted.turn).toBe(0);
  });

  test('a bluffed +4, challenged: the player who played it draws 4, the challenger plays', () => {
    const state = table({
      hands: [['wild4-a', 'laut-1-a'], ['koral-2-a'], ['koral-3-a']],
      top: 'laut-7-a',
      drawPile: filler,
      rules: { challenge: true },
    });
    const next = play(state, [
      [0, { type: 'play', cardId: 'wild4-a', color: 'plum' }],
      [1, { type: 'challenge' }],
    ]);
    expect(next.hands[0]).toHaveLength(5);
    expect(next.turn).toBe(1);
  });

  test('an honest +4, challenged: the challenger draws 6 and is skipped', () => {
    const state = table({
      hands: [['wild4-a', 'koral-1-a'], ['koral-2-a'], ['koral-3-a']],
      top: 'laut-7-a',
      drawPile: [...filler, 'kunyit-1-a', 'kunyit-2-a'],
      rules: { challenge: true },
    });
    const next = play(state, [
      [0, { type: 'play', cardId: 'wild4-a', color: 'plum' }],
      [1, { type: 'challenge' }],
    ]);
    expect(next.hands[1]).toHaveLength(7);
    expect(next.turn).toBe(2);
  });

  test('a last-card +4 accepted by the next player still ends the round for its player', () => {
    const state = table({
      hands: [['wild4-a'], ['koral-2-a'], ['koral-3-a']],
      top: 'laut-7-a',
      drawPile: filler,
      rules: { challenge: true, match: 'bestOf3' },
    });
    const next = play(state, [
      [0, { type: 'play', cardId: 'wild4-a', color: 'plum' }],
      [1, { type: 'accept' }],
    ]);
    expect(next.phase).toBe('roundOver');
    expect(next.winner).toBe(0);
  });
});

describe('Siji and catching with three players', () => {
  test('any other player can catch a forgotten Siji', () => {
    const state = table({
      hands: [['laut-1-a', 'laut-2-a'], ['koral-3-a'], ['koral-4-a']],
      top: 'laut-7-a',
      drawPile: filler,
    });
    const next = play(state, [
      [0, { type: 'play', cardId: 'laut-1-a' }],
      [2, { type: 'catch' }],
    ]);
    expect(next.hands[0]).toHaveLength(3);
  });

  test('nobody catches themselves', () => {
    const state = table({
      hands: [['laut-1-a', 'laut-2-a'], ['koral-3-a'], ['koral-4-a']],
      top: 'laut-7-a',
    });
    const forgot = ok(apply(state, 0, { type: 'play', cardId: 'laut-1-a' }));
    expect(apply(forgot, 0, { type: 'catch' })).toEqual({ ok: false, code: 'illegal_action' });
  });
});

describe('scores and rounds with more players', () => {
  test("the round winner scores every opponent's remaining cards", () => {
    const state = table({
      hands: [['laut-1-a'], ['koral-3-a', 'wild-a'], ['plum-skip-a'], ['kunyit-9-a']],
      top: 'laut-7-a',
      rules: { match: 'points' },
    });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'laut-1-a' }));
    expect(next.scores).toEqual([3 + 50 + 20 + 9, 0, 0, 0]);
  });

  test('the next round starts with the player after the winner, in the usual direction', () => {
    const kunyit = [1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap((n) => [`kunyit-${n}-a`, `kunyit-${n}-b`]);
    const state = table({
      hands: [['koral-3-a'], ['laut-1-a'], ['plum-skip-a']],
      top: 'laut-7-a',
      drawPile: kunyit,
      turn: 1,
      direction: -1,
      rules: { match: 'bestOf3', handSize: 5 },
    });
    const over = ok(apply(state, 1, { type: 'play', cardId: 'laut-1-a' }));
    const next = ok(apply(over, 0, { type: 'nextRound' }));
    expect(next.direction).toBe(1);
    expect(next.turn).toBe(2);
  });

  test('four players are each dealt a hand, and every card is still there', () => {
    const state = ok(apply(createGame(defaultRules, [1, 2, 3, 4], 4), 0, { type: 'nextRound' }));
    expect(state.hands.map((hand) => hand.length)).toEqual([7, 7, 7, 7]);
    expect(allCards(state)).toHaveLength(108);
  });

  test('ten players with the biggest hand are each dealt ten cards', () => {
    const lobby = createGame({ ...defaultRules, handSize: 10 }, [1, 2, 3, 4], 10);
    const state = ok(apply(lobby, 0, { type: 'nextRound' }));
    expect(state.hands.map((hand) => hand.length)).toEqual(Array(10).fill(10));
    expect(state.drawPile).toHaveLength(108 - 100 - state.discard.length);
    expect(allCards(state)).toHaveLength(108);
  });

  test('a game has two to ten seats', () => {
    for (const players of [1, 11]) {
      expect(() => createGame(defaultRules, [1, 2, 3, 4], players)).toThrow('2 to 10 seats');
    }
  });

  test('start with some seats empty: only the seated players get cards', () => {
    const lobby = createGame(defaultRules, [1, 2, 3, 4], 4);
    const state = ok(apply(lobby, 0, { type: 'start', seats: [0, 2] }));
    expect(state.out).toEqual([false, true, false, true]);
    expect(state.hands.map((hand) => hand.length)).toEqual([7, 0, 7, 0]);
    expect([0, 2]).toContain(state.turn);
    expect(allCards(state)).toHaveLength(108);
  });

  test('start needs at least two seats', () => {
    const lobby = createGame(defaultRules, [1, 2, 3, 4], 4);
    expect(apply(lobby, 0, { type: 'start', seats: [1] })).toEqual({
      ok: false,
      code: 'illegal_action',
    });
  });
});

describe('a player who leaves or times out three times', () => {
  test('with three players left, the player is out and the others play on', () => {
    const state = table({
      hands: [['laut-1-a', 'laut-2-a'], ['koral-3-a', 'koral-4-a'], ['koral-5-a']],
      top: 'laut-7-a',
      drawPile: filler,
      turn: 1,
    });
    const before = allCards(state).length;
    const result = apply(state, 0, { type: 'forfeit' });
    const next = ok(result);
    expect(next.out).toEqual([true, false, false]);
    expect(next.hands[0]).toEqual([]);
    expect(next.phase).toBe('turn');
    expect(allCards(next)).toHaveLength(before);
    expect(result.ok && result.events).toContainEqual({ type: 'removed', seat: 0 });
  });

  test('the player whose turn it was times out a third time: the turn passes on', () => {
    const state = {
      ...table({
        hands: [['laut-1-a'], ['koral-3-a', 'koral-4-a'], ['koral-5-a']],
        top: 'laut-7-a',
        drawPile: filler,
        turn: 1,
      }),
      timeouts: [0, 2, 0],
    };
    const next = ok(apply(state, 1, { type: 'timeout' }));
    expect(next.out).toEqual([false, true, false]);
    expect(next.turn).toBe(2);
  });

  test('when only two are left, leaving ends the match for the other one', () => {
    const state = table({
      hands: [['laut-1-a'], [], ['koral-5-a']],
      out: [false, true, false],
      top: 'laut-7-a',
    });
    const next = ok(apply(state, 2, { type: 'forfeit' }));
    expect(next.phase).toBe('matchOver');
    expect(next.winner).toBe(0);
  });
});

describe('swapping hands with three players', () => {
  const rules = { sevenZero: true };

  test('a 7 swaps with the chosen player', () => {
    const state = table({
      hands: [['laut-7-b', 'laut-1-a'], ['koral-3-a'], ['koral-4-a', 'koral-5-a', 'koral-6-a']],
      top: 'laut-9-a',
      rules,
    });
    const result = apply(state, 0, { type: 'play', cardId: 'laut-7-b', target: 2 });
    const next = ok(result);
    expect(ids(next.hands[0])).toEqual(['koral-4-a', 'koral-5-a', 'koral-6-a']);
    expect(ids(next.hands[2])).toEqual(['laut-1-a']);
    expect(ids(next.hands[1])).toEqual(['koral-3-a']);
    expect(result.ok && result.events).toContainEqual({ type: 'swapped', seats: [0, 2] });
  });

  test('a 7 without a valid player to swap with is rejected', () => {
    const state = table({
      hands: [['laut-7-b', 'laut-1-a'], ['koral-3-a'], ['koral-4-a'], []],
      out: [false, false, false, true],
      top: 'laut-9-a',
      rules,
    });
    for (const target of [undefined, 0, 3] as const) {
      expect(apply(state, 0, { type: 'play', cardId: 'laut-7-b', target })).toEqual({
        ok: false,
        code: 'illegal_action',
      });
    }
  });

  test('a 0 passes every hand to the next player in the turn order', () => {
    const state = table({
      hands: [['laut-0-a', 'laut-1-a'], ['koral-3-a'], ['koral-4-a', 'koral-5-a']],
      top: 'laut-9-a',
      rules,
    });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'laut-0-a' }));
    expect(ids(next.hands[1])).toEqual(['laut-1-a']);
    expect(ids(next.hands[2])).toEqual(['koral-3-a']);
    expect(ids(next.hands[0])).toEqual(['koral-4-a', 'koral-5-a']);
  });
});

describe('PlayerView with more players', () => {
  test('shows every hand size and no other hand, and reveals the others once the round is over', () => {
    const state = table({
      hands: [['laut-1-a'], ['koral-3-a', 'koral-4-a'], ['plum-5-a']],
      top: 'laut-7-a',
    });
    const view = viewFor(state, 1);
    expect(view.handCounts).toEqual([1, 2, 1]);
    expect(JSON.stringify(view)).not.toContain('laut-1-a');
    expect(JSON.stringify(view)).not.toContain('plum-5-a');
    const over = ok(apply(state, 0, { type: 'play', cardId: 'laut-1-a' }));
    expect(viewFor(over, 1).revealed).toEqual([[], [], [card('plum-5-a')]]);
    expect(cardPoints(card('plum-5-a'))).toBe(5);
  });
});
