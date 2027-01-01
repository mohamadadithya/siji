import { describe, expect, test } from 'vitest';
import { apply, cardPoints, createGame, defaultRules } from '../src/index';
import type { GameState, Rules } from '../src/index';
import { ids, ok, play, table } from './helpers';

const seed = [11, 22, 33, 44];
const start = (rules: Partial<Rules>) =>
  ok(apply(createGame({ ...defaultRules, ...rules }, seed), 0, { type: 'nextRound' }));

describe('default rules', () => {
  test('match the rules from before these choices existed', () => {
    expect(defaultRules).toEqual({
      game: 'siji',
      match: 'one',
      pointsTarget: 500,
      handSize: 7,
      stack: false,
      wild4OnDraw2: false,
      challenge: false,
      drawUntil: false,
      teams: false,
      punishment: false,
      dare: 'off',
      juryTime: 60,
      board: 'far',
      laps: 15,
      adult: false,
      callPenalty: 2,
      sevenZero: false,
      timer: 0,
      duration: 0,
    });
  });
});

describe('hand size', () => {
  test.each([5, 7, 10] as const)('%i cards each at the start of a round', (handSize) => {
    const state = start({ handSize });
    expect(state.hands[0]).toHaveLength(handSize);
    expect(state.hands[1]).toHaveLength(handSize);
    expect(state.drawPile).toHaveLength(108 - 2 * handSize - 1);
  });
});

describe('points target', () => {
  // A dealt table where seat 0 holds only a card that fits the opening card.
  function lastCard(pointsTarget: Rules['pointsTarget'], score: number): GameState {
    const fresh = start({ match: 'points', pointsTarget });
    const top = fresh.discard[0];
    const winning = fresh.drawPile.find((c) => c.color === top?.color && c.face.kind === 'number');
    if (!winning) throw new Error('No matching card in the draw pile');
    return {
      ...fresh,
      turn: 0,
      scores: [score, 0],
      hands: [[winning], fresh.hands.flat()],
      drawPile: fresh.drawPile.filter((c) => c !== winning),
    };
  }
  const winRound = (state: GameState) =>
    ok(apply(state, 0, { type: 'play', cardId: state.hands[0]?.[0]?.id ?? '' }));

  test.each([200, 500, 1000] as const)('to %i: one point short is not enough', (target) => {
    const state = lastCard(target, 0);
    const gained = (state.hands[1] ?? []).reduce((sum, c) => sum + cardPoints(c), 0);
    expect(winRound(lastCard(target, target - gained - 1)).phase).toBe('roundOver');
    expect(winRound(lastCard(target, target - gained)).phase).toBe('matchOver');
  });
});

describe('+4 on top of +2', () => {
  const rules = { stack: true, wild4OnDraw2: true };

  test('+2 answered with +4: total 6, the +2 player must answer a +4', () => {
    const state = table({
      hands: [
        ['laut-draw2-a', 'laut-1-a'],
        ['wild4-a', 'koral-2-a'],
      ],
      top: 'laut-7-a',
      rules,
    });
    const next = play(state, [
      [0, { type: 'play', cardId: 'laut-draw2-a' }],
      [1, { type: 'play', cardId: 'wild4-a', color: 'plum' }],
    ]);
    expect(next.phase).toBe('respond');
    expect(next.turn).toBe(0);
    expect(next.pending).toMatchObject({ kind: 'wild4', total: 6, canChallenge: false });
  });

  test('after +4 on +2, a +2 can no longer be stacked', () => {
    const state = table({
      hands: [
        ['laut-draw2-a', 'plum-draw2-a', 'laut-1-a'],
        ['wild4-a', 'koral-2-a'],
      ],
      top: 'laut-7-a',
      rules,
    });
    const next = play(state, [
      [0, { type: 'play', cardId: 'laut-draw2-a' }],
      [1, { type: 'play', cardId: 'wild4-a', color: 'plum' }],
    ]);
    expect(apply(next, 0, { type: 'play', cardId: 'plum-draw2-a' })).toEqual({
      ok: false,
      code: 'illegal_card',
    });
  });

  test('without stacking, the choice changes nothing: +2 is drawn at once', () => {
    const state = table({
      hands: [
        ['laut-draw2-a', 'laut-1-a'],
        ['wild4-a', 'koral-2-a'],
      ],
      top: 'laut-7-a',
      drawPile: ['plum-1-a', 'plum-2-a'],
      rules: { wild4OnDraw2: true },
    });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'laut-draw2-a' }));
    expect(next.phase).toBe('turn');
    expect(next.hands[1]).toHaveLength(4);
  });

  test('a +4 that breaks the challenge rule cannot be stacked on +2 either', () => {
    const state = table({
      hands: [
        ['laut-draw2-a', 'laut-1-a'],
        ['wild4-a', 'laut-2-a'],
      ],
      top: 'laut-7-a',
      rules,
    });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'laut-draw2-a' }));
    expect(apply(next, 1, { type: 'play', cardId: 'wild4-a', color: 'plum' })).toEqual({
      ok: false,
      code: 'illegal_card',
    });
  });
});

describe('penalty for a forgotten Siji', () => {
  test.each([2, 4] as const)('caught: draw %i', (callPenalty) => {
    const state = table({
      hands: [
        ['laut-1-a', 'laut-2-a'],
        ['koral-3-a', 'koral-4-a'],
      ],
      top: 'laut-7-a',
      drawPile: ['plum-1-a', 'plum-2-a', 'plum-3-a', 'plum-4-a', 'plum-5-a'],
      rules: { callPenalty },
    });
    const next = play(state, [
      [0, { type: 'play', cardId: 'laut-1-a' }],
      [1, { type: 'catch' }],
    ]);
    expect(next.hands[0]).toHaveLength(1 + callPenalty);
  });
});

describe('swapping hands on 7 and 0', () => {
  test('playing a 7: the two players swap hands', () => {
    const state = table({
      hands: [
        ['laut-7-b', 'laut-1-a', 'laut-2-a'],
        ['koral-3-a', 'koral-4-a', 'koral-5-a'],
      ],
      top: 'laut-9-a',
      rules: { sevenZero: true },
    });
    const result = apply(state, 0, { type: 'play', cardId: 'laut-7-b' });
    const next = ok(result);
    expect(ids(next.hands[0])).toEqual(['koral-3-a', 'koral-4-a', 'koral-5-a']);
    expect(ids(next.hands[1])).toEqual(['laut-1-a', 'laut-2-a']);
    expect(next.turn).toBe(1);
    expect(result.ok && result.events).toContainEqual({ type: 'swapped', seats: [0, 1] });
  });

  test('playing a 0: hands pass along the turn order, so two players swap', () => {
    const state = table({
      hands: [
        ['laut-0-a', 'laut-1-a'],
        ['koral-3-a', 'koral-4-a', 'koral-5-a'],
      ],
      top: 'laut-9-a',
      rules: { sevenZero: true },
    });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'laut-0-a' }));
    expect(ids(next.hands[0])).toEqual(['koral-3-a', 'koral-4-a', 'koral-5-a']);
    expect(ids(next.hands[1])).toEqual(['laut-1-a']);
  });

  test('the Siji mark goes with the hand', () => {
    const state = table({
      hands: [['laut-7-b', 'laut-1-a', 'laut-2-a'], ['koral-3-a']],
      top: 'laut-9-a',
      rules: { sevenZero: true },
    });
    const next = play(state, [
      [1, { type: 'call' }],
      [0, { type: 'play', cardId: 'laut-7-b' }],
    ]);
    expect(next.called).toEqual([true, false]);
  });

  test('nobody can be caught for the swap', () => {
    const state = table({
      hands: [
        ['laut-7-b', 'laut-1-a'],
        ['koral-3-a', 'koral-4-a', 'koral-5-a'],
      ],
      top: 'laut-9-a',
      rules: { sevenZero: true },
    });
    const forgot = ok(apply(state, 0, { type: 'play', cardId: 'laut-7-b' }));
    expect(forgot.catchable).toBeNull();
    expect(apply(forgot, 0, { type: 'catch' })).toEqual({ ok: false, code: 'illegal_action' });
  });

  test('a 7 as the last card wins the round without a swap', () => {
    const state = table({
      hands: [['laut-7-b'], ['koral-3-a']],
      top: 'laut-9-a',
      rules: { sevenZero: true },
    });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'laut-7-b' }));
    expect(next.phase).toBe('matchOver');
    expect(next.winner).toBe(0);
    expect(ids(next.hands[1])).toEqual(['koral-3-a']);
  });

  test('without the rule, a 7 swaps nothing', () => {
    const state = table({
      hands: [['laut-7-b', 'laut-1-a'], ['koral-3-a']],
      top: 'laut-9-a',
    });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'laut-7-b' }));
    expect(ids(next.hands[0])).toEqual(['laut-1-a']);
  });
});

describe('changing the rules between matches', () => {
  const lobby = () => createGame(defaultRules, seed, 3);
  const changed: Rules = { ...defaultRules, match: 'bestOf3', handSize: 5, stack: true, timer: 20 };

  test('in the lobby, the next match is played with the new rules', () => {
    const result = apply(lobby(), 0, { type: 'setRules', rules: changed });
    const state = ok(result);
    expect(state.rules).toEqual(changed);
    expect(state.phase).toBe('lobby');
    expect(result.ok && result.events).toEqual([{ type: 'rulesChanged' }]);
    const started = ok(apply(state, 0, { type: 'start', seats: [0, 1, 2] }));
    expect(started.hands[0]).toHaveLength(5);
  });

  test('after a match is over, the rules can change before the next one', () => {
    const over: GameState = { ...start({}), phase: 'matchOver' };
    expect(ok(apply(over, 1, { type: 'setRules', rules: changed })).rules).toEqual(changed);
  });

  test('during a match, the rules cannot change', () => {
    expect(apply(start({}), 0, { type: 'setRules', rules: changed })).toEqual({
      ok: false,
      code: 'illegal_action',
    });
  });
});
