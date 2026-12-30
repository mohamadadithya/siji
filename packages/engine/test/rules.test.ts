import { describe, expect, test } from 'vitest';
import { apply } from '../src/index';
import { ids, ok, play, table } from './helpers';

describe('legal moves', () => {
  test('laut 7 on discard, play koral 7: accepted, active color koral', () => {
    const state = table({ hands: [['koral-7-a', 'plum-1-a'], ['laut-2-a']], top: 'laut-7-a' });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'koral-7-a' }));
    expect(next.activeColor).toBe('koral');
    expect(next.discard.at(-1)?.id).toBe('koral-7-a');
    expect(next.turn).toBe(1);
  });

  test('laut 7 on discard, play koral 3: rejected illegal_card', () => {
    const state = table({ hands: [['koral-3-a', 'plum-1-a'], ['laut-2-a']], top: 'laut-7-a' });
    expect(apply(state, 0, { type: 'play', cardId: 'koral-3-a' })).toEqual({
      ok: false,
      code: 'illegal_card',
    });
  });

  test('same symbol may be played across colors', () => {
    const state = table({
      hands: [['koral-skip-a', 'plum-1-a'], ['laut-2-a']],
      top: 'laut-skip-a',
    });
    expect(apply(state, 0, { type: 'play', cardId: 'koral-skip-a' }).ok).toBe(true);
  });

  test('out of turn: rejected not_your_turn', () => {
    const state = table({ hands: [['laut-1-a'], ['laut-2-a', 'laut-3-a']], top: 'laut-7-a' });
    expect(apply(state, 1, { type: 'play', cardId: 'laut-2-a' })).toEqual({
      ok: false,
      code: 'not_your_turn',
    });
  });

  test('a card not in hand is rejected illegal_card', () => {
    const state = table({ hands: [['laut-1-a', 'laut-2-a'], ['laut-3-a']], top: 'laut-7-a' });
    expect(apply(state, 0, { type: 'play', cardId: 'laut-3-a' })).toEqual({
      ok: false,
      code: 'illegal_card',
    });
  });

  test('a wild card without a chosen color is rejected illegal_action', () => {
    const state = table({ hands: [['wild-a', 'laut-2-a'], ['laut-3-a']], top: 'laut-7-a' });
    expect(apply(state, 0, { type: 'play', cardId: 'wild-a' })).toEqual({
      ok: false,
      code: 'illegal_action',
    });
  });

  test('a wild card changes the active color and passes the turn', () => {
    const state = table({ hands: [['wild-a', 'laut-2-a'], ['laut-3-a']], top: 'laut-7-a' });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'wild-a', color: 'plum' }));
    expect(next.activeColor).toBe('plum');
    expect(next.turn).toBe(1);
  });
});

describe('action cards with two players', () => {
  test('reverse: the same player goes again', () => {
    const state = table({ hands: [['laut-reverse-a', 'laut-1-a'], ['laut-2-a']], top: 'laut-7-a' });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'laut-reverse-a' }));
    expect(next.turn).toBe(0);
    expect(next.phase).toBe('turn');
  });

  test('skip: the same player goes again', () => {
    const state = table({ hands: [['laut-skip-a', 'laut-1-a'], ['laut-2-a']], top: 'laut-7-a' });
    expect(ok(apply(state, 0, { type: 'play', cardId: 'laut-skip-a' })).turn).toBe(0);
  });

  test('stacking off, play +2: opponent draws 2 at once, player goes again', () => {
    const state = table({
      hands: [['laut-draw2-a', 'laut-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile: ['kunyit-1-a', 'kunyit-2-a', 'kunyit-3-a'],
    });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'laut-draw2-a' }));
    expect(ids(next.hands[1])).toEqual(['laut-2-a', 'kunyit-1-a', 'kunyit-2-a']);
    expect(next.turn).toBe(0);
    expect(next.phase).toBe('turn');
  });

  test('challenge and stacking off, play an honest +4: opponent draws 4, player goes again', () => {
    const state = table({
      hands: [['wild4-a', 'plum-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile: ['kunyit-1-a', 'kunyit-2-a', 'kunyit-3-a', 'kunyit-4-a'],
    });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'wild4-a', color: 'plum' }));
    expect(next.hands[1]).toHaveLength(5);
    expect(next.turn).toBe(0);
    expect(next.activeColor).toBe('plum');
  });
});

describe('stacking +2 and +4', () => {
  const rules = { stack: true };
  const drawPile = ['kunyit-1-a', 'kunyit-2-a', 'kunyit-3-a', 'kunyit-4-a', 'kunyit-5-a'];

  test('+2 puts the opponent in the respond phase', () => {
    const state = table({
      rules,
      hands: [
        ['laut-draw2-a', 'laut-1-a'],
        ['koral-draw2-a', 'laut-2-a'],
      ],
      top: 'laut-7-a',
      drawPile,
    });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'laut-draw2-a' }));
    expect(next.phase).toBe('respond');
    expect(next.turn).toBe(1);
    expect(next.pending).toEqual({
      kind: 'draw2',
      total: 2,
      from: 0,
      canChallenge: false,
      bluff: false,
    });
  });

  test('+2, answered with +2, then accepted: first player draws 4 and is skipped', () => {
    const state = table({
      rules,
      hands: [
        ['laut-draw2-a', 'laut-1-a'],
        ['koral-draw2-a', 'laut-2-a'],
      ],
      top: 'laut-7-a',
      drawPile,
    });
    const next = play(state, [
      [0, { type: 'play', cardId: 'laut-draw2-a' }],
      [1, { type: 'play', cardId: 'koral-draw2-a' }],
      [0, { type: 'accept' }],
    ]);
    expect(next.hands[0]).toHaveLength(5);
    expect(next.turn).toBe(1);
    expect(next.phase).toBe('turn');
    expect(next.pending).toBeNull();
  });

  test('+2 answered with +4: rejected illegal_card', () => {
    const state = table({
      rules,
      hands: [
        ['laut-draw2-a', 'laut-1-a'],
        ['wild4-a', 'kunyit-9-a'],
      ],
      top: 'laut-7-a',
      drawPile,
    });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'laut-draw2-a' }));
    expect(apply(next, 1, { type: 'play', cardId: 'wild4-a', color: 'plum' })).toEqual({
      ok: false,
      code: 'illegal_card',
    });
  });

  test('in the respond phase only same-kind cards may be played', () => {
    const state = table({
      rules,
      hands: [
        ['laut-draw2-a', 'laut-1-a'],
        ['laut-2-a', 'laut-3-a'],
      ],
      top: 'laut-7-a',
      drawPile,
    });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'laut-draw2-a' }));
    expect(apply(next, 1, { type: 'play', cardId: 'laut-2-a' })).toEqual({
      ok: false,
      code: 'illegal_card',
    });
    expect(apply(next, 1, { type: 'draw' })).toEqual({ ok: false, code: 'illegal_action' });
  });

  test('+4 stacked on +4: total 8 and cannot be challenged', () => {
    const state = table({
      rules: { stack: true, challenge: true },
      hands: [
        ['wild4-a', 'laut-1-a'],
        ['wild4-b', 'laut-2-a'],
      ],
      top: 'laut-7-a',
      drawPile: [...drawPile, 'kunyit-6-a', 'kunyit-7-a', 'kunyit-8-a'],
    });
    const next = play(state, [
      [0, { type: 'play', cardId: 'wild4-a', color: 'kunyit' }],
      [1, { type: 'play', cardId: 'wild4-b', color: 'plum' }],
    ]);
    expect(next.pending).toMatchObject({
      kind: 'wild4',
      total: 8,
      canChallenge: false,
      bluff: false,
    });
    expect(next.activeColor).toBe('plum');
    expect(apply(next, 0, { type: 'challenge' })).toEqual({ ok: false, code: 'illegal_action' });
  });
});

describe('challenging a wild +4', () => {
  const drawPile = [
    'kunyit-1-a',
    'kunyit-2-a',
    'kunyit-3-a',
    'kunyit-4-a',
    'kunyit-5-a',
    'kunyit-6-a',
  ];

  test('challenge off and still holding the active color: +4 rejected illegal_card', () => {
    const state = table({ hands: [['wild4-a', 'laut-1-a'], ['laut-2-a']], top: 'laut-7-a' });
    expect(apply(state, 0, { type: 'play', cardId: 'wild4-a', color: 'plum' })).toEqual({
      ok: false,
      code: 'illegal_card',
    });
  });

  test('challenge on: +4 allowed while holding the active color, opponent enters respond', () => {
    const state = table({
      rules: { challenge: true },
      hands: [['wild4-a', 'laut-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile,
    });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'wild4-a', color: 'plum' }));
    expect(next.phase).toBe('respond');
    expect(next.pending).toEqual({
      kind: 'wild4',
      total: 4,
      from: 0,
      canChallenge: true,
      bluff: true,
    });
  });

  test('bluffed +4 then challenged: +4 player draws 4, challenger plays', () => {
    const state = table({
      rules: { challenge: true },
      hands: [['wild4-a', 'laut-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile,
    });
    const next = play(state, [
      [0, { type: 'play', cardId: 'wild4-a', color: 'plum' }],
      [1, { type: 'challenge' }],
    ]);
    expect(next.hands[0]).toHaveLength(5);
    expect(next.hands[1]).toHaveLength(1);
    expect(next.turn).toBe(1);
    expect(next.phase).toBe('turn');
    expect(next.activeColor).toBe('plum');
  });

  test('honest +4 then challenged: challenger draws 6 and is skipped', () => {
    const state = table({
      rules: { challenge: true },
      hands: [['wild4-a', 'plum-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile,
    });
    const next = play(state, [
      [0, { type: 'play', cardId: 'wild4-a', color: 'plum' }],
      [1, { type: 'challenge' }],
    ]);
    expect(next.hands[1]).toHaveLength(7);
    expect(next.turn).toBe(0);
    expect(next.phase).toBe('turn');
  });

  test('+4 accepted without a challenge: opponent draws 4 and is skipped', () => {
    const state = table({
      rules: { challenge: true },
      hands: [['wild4-a', 'plum-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile,
    });
    const next = play(state, [
      [0, { type: 'play', cardId: 'wild4-a', color: 'plum' }],
      [1, { type: 'accept' }],
    ]);
    expect(next.hands[1]).toHaveLength(5);
    expect(next.turn).toBe(0);
  });

  test('+2 cannot be challenged', () => {
    const state = table({
      rules: { stack: true, challenge: true },
      hands: [['laut-draw2-a', 'plum-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile,
    });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'laut-draw2-a' }));
    expect(apply(next, 1, { type: 'challenge' })).toEqual({ ok: false, code: 'illegal_action' });
  });
});

describe('drawing cards', () => {
  test('drawn card does not fit: turn passes', () => {
    const state = table({
      hands: [['koral-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile: ['kunyit-3-a', 'laut-4-a'],
    });
    const next = ok(apply(state, 0, { type: 'draw' }));
    expect(ids(next.hands[0])).toEqual(['koral-1-a', 'kunyit-3-a']);
    expect(next.turn).toBe(1);
    expect(next.phase).toBe('turn');
  });

  test('drawn card fits: enters drawn phase, may be played', () => {
    const state = table({
      hands: [['koral-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile: ['laut-3-a'],
    });
    const drawn = ok(apply(state, 0, { type: 'draw' }));
    expect(drawn.phase).toBe('drawn');
    expect(drawn.drawnCardId).toBe('laut-3-a');
    const next = ok(apply(drawn, 0, { type: 'play', cardId: 'laut-3-a' }));
    expect(next.turn).toBe(1);
    expect(next.drawnCardId).toBeNull();
  });

  test('drawn phase: only the card just drawn may be played', () => {
    const state = table({
      hands: [['laut-1-a', 'koral-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile: ['laut-3-a'],
    });
    const drawn = ok(apply(state, 0, { type: 'draw' }));
    expect(apply(drawn, 0, { type: 'play', cardId: 'laut-1-a' })).toEqual({
      ok: false,
      code: 'illegal_card',
    });
  });

  test('drawn phase: keep passes the turn', () => {
    const state = table({
      hands: [['koral-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile: ['laut-3-a'],
    });
    const next = play(state, [
      [0, { type: 'draw' }],
      [0, { type: 'keep' }],
    ]);
    expect(next.turn).toBe(1);
    expect(next.phase).toBe('turn');
    expect(ids(next.hands[0])).toEqual(['koral-1-a', 'laut-3-a']);
  });

  test('keep outside the drawn phase is rejected illegal_action', () => {
    const state = table({ hands: [['koral-1-a'], ['laut-2-a']], top: 'laut-7-a' });
    expect(apply(state, 0, { type: 'keep' })).toEqual({ ok: false, code: 'illegal_action' });
  });

  test('draw until playable, no playable card: one card per draw, until one fits', () => {
    const state = table({
      rules: { drawUntil: true },
      hands: [['koral-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile: ['kunyit-3-a', 'plum-4-a', 'laut-5-a', 'laut-6-a'],
    });
    const result = apply(state, 0, { type: 'draw' });
    const first = ok(result);
    expect(ids(first.hands[0])).toEqual(['koral-1-a', 'kunyit-3-a']);
    expect(first.phase).toBe('turn');
    expect(first.turn).toBe(0);
    expect(result.ok && result.events).toEqual([{ type: 'drew', seat: 0, count: 1 }]);

    const last = play(first, [
      [0, { type: 'draw' }],
      [0, { type: 'draw' }],
    ]);
    expect(ids(last.hands[0])).toEqual(['koral-1-a', 'kunyit-3-a', 'plum-4-a', 'laut-5-a']);
    expect(last.phase).toBe('drawn');
    expect(last.drawnCardId).toBe('laut-5-a');
  });

  test('draw until playable, between draws: keep and a card that does not fit are rejected', () => {
    const state = table({
      rules: { drawUntil: true },
      hands: [['koral-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile: ['kunyit-3-a', 'laut-5-a'],
    });
    const drawn = ok(apply(state, 0, { type: 'draw' }));
    expect(apply(drawn, 0, { type: 'keep' })).toEqual({ ok: false, code: 'illegal_action' });
    expect(apply(drawn, 0, { type: 'play', cardId: 'kunyit-3-a' })).toEqual({
      ok: false,
      code: 'illegal_card',
    });
  });

  test('draw until playable, no cards left to draw: the turn passes', () => {
    const state = table({
      rules: { drawUntil: true },
      hands: [['koral-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile: ['kunyit-3-a'],
    });
    const next = play(state, [
      [0, { type: 'draw' }],
      [0, { type: 'draw' }],
    ]);
    expect(next.hands[0]).toHaveLength(2);
    expect(next.turn).toBe(1);
  });

  test('draw until playable, holding a playable card: still draws 1', () => {
    const state = table({
      rules: { drawUntil: true },
      hands: [['laut-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile: ['kunyit-3-a', 'laut-5-a'],
    });
    const next = ok(apply(state, 0, { type: 'draw' }));
    expect(ids(next.hands[0])).toEqual(['laut-1-a', 'kunyit-3-a']);
    expect(next.turn).toBe(1);
  });

  test('draw pile empty: discards are reshuffled, top card stays', () => {
    const state = table({
      hands: [['koral-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      discardBelow: ['kunyit-3-a', 'plum-4-a'],
    });
    const result = apply(state, 0, { type: 'draw' });
    const next = ok(result);
    expect(next.hands[0]).toHaveLength(2);
    expect(ids(next.discard)).toEqual(['laut-7-a']);
    expect(next.drawPile).toHaveLength(1);
    expect(result.ok && result.events).toContainEqual({ type: 'reshuffled' });
  });

  test('draw pile and discards both empty: draw what there is, then turn passes', () => {
    const state = table({
      hands: [['laut-draw2-a', 'laut-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
    });
    // Only the laut 7 under the +2 can be reshuffled, so the opponent gets just one.
    const hit = ok(apply(state, 0, { type: 'play', cardId: 'laut-draw2-a' }));
    expect(ids(hit.hands[1])).toEqual(['laut-2-a', 'laut-7-a']);
    const empty = ok(apply({ ...hit, activeColor: 'koral' }, 0, { type: 'draw' }));
    expect(ids(empty.hands[0])).toEqual(['laut-1-a']);
    expect(empty.turn).toBe(1);
  });
});

describe('Siji call and catch', () => {
  test('one card left without calling Siji: opponent can catch', () => {
    const state = table({
      hands: [['laut-1-a', 'laut-2-a'], ['koral-3-a']],
      top: 'laut-7-a',
      drawPile: ['kunyit-1-a', 'kunyit-2-a'],
    });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'laut-1-a' }));
    expect(next.catchable).toBe(0);
  });

  test('one card left, not called, opponent catches: draw 2', () => {
    const state = table({
      hands: [['laut-1-a', 'laut-2-a'], ['koral-3-a']],
      top: 'laut-7-a',
      drawPile: ['kunyit-1-a', 'kunyit-2-a'],
    });
    const next = play(state, [
      [0, { type: 'play', cardId: 'laut-1-a' }],
      [1, { type: 'catch' }],
    ]);
    expect(next.hands[0]).toHaveLength(3);
    expect(next.catchable).toBeNull();
  });

  test('one card left, not called, opponent plays a card first: can no longer be caught', () => {
    const state = table({
      hands: [
        ['laut-1-a', 'laut-2-a'],
        ['laut-3-a', 'koral-4-a', 'koral-5-a'],
      ],
      top: 'laut-7-a',
      drawPile: ['kunyit-1-a', 'kunyit-2-a'],
    });
    const next = play(state, [
      [0, { type: 'play', cardId: 'laut-1-a' }],
      [1, { type: 'play', cardId: 'laut-3-a' }],
    ]);
    expect(next.catchable).toBeNull();
    expect(apply(next, 1, { type: 'catch' })).toEqual({ ok: false, code: 'illegal_action' });
  });

  test('Siji called before playing the second-to-last card: cannot be caught', () => {
    const state = table({
      hands: [['laut-1-a', 'laut-2-a'], ['koral-3-a']],
      top: 'laut-7-a',
    });
    const next = play(state, [
      [0, { type: 'call' }],
      [0, { type: 'play', cardId: 'laut-1-a' }],
    ]);
    expect(next.catchable).toBeNull();
    expect(apply(next, 1, { type: 'catch' })).toEqual({ ok: false, code: 'illegal_action' });
  });

  test('Siji called after playing the second-to-last card: escapes the catch', () => {
    const state = table({
      hands: [['laut-1-a', 'laut-2-a'], ['koral-3-a']],
      top: 'laut-7-a',
    });
    const next = play(state, [
      [0, { type: 'play', cardId: 'laut-1-a' }],
      [0, { type: 'call' }],
    ]);
    expect(next.catchable).toBeNull();
  });

  test('Siji called with more than two cards: ignored without penalty', () => {
    const state = table({
      hands: [['laut-1-a', 'laut-2-a', 'laut-3-a'], ['koral-3-a']],
      top: 'laut-7-a',
    });
    const result = apply(state, 0, { type: 'call' });
    expect(result).toEqual({ ok: true, state, events: [] });
  });

  test('the Siji mark clears when the hand grows past two', () => {
    const state = table({
      hands: [['laut-1-a', 'koral-2-a'], ['koral-3-a']],
      top: 'laut-7-a',
      drawPile: ['kunyit-1-a', 'kunyit-2-a'],
    });
    const next = play(state, [
      [0, { type: 'call' }],
      [0, { type: 'draw' }],
    ]);
    expect(next.called[0]).toBe(false);
  });

  test('catching when the opponent did not forget is rejected illegal_action', () => {
    const state = table({ hands: [['laut-1-a', 'laut-2-a'], ['koral-3-a']], top: 'laut-7-a' });
    expect(apply(state, 1, { type: 'catch' })).toEqual({ ok: false, code: 'illegal_action' });
  });
});

describe('end of round', () => {
  test('last card: round is over, winner is recorded', () => {
    const state = table({ hands: [['laut-1-a'], ['koral-3-a', 'wild-a']], top: 'laut-7-a' });
    const result = apply(state, 0, { type: 'play', cardId: 'laut-1-a' });
    const next = ok(result);
    expect(next.phase).toBe('matchOver');
    expect(next.winner).toBe(0);
  });

  test('last card +2: opponent still draws 2 even with stacking on', () => {
    const state = table({
      rules: { stack: true, match: 'points' },
      hands: [['laut-draw2-a'], ['koral-draw2-a']],
      top: 'laut-7-a',
      drawPile: ['kunyit-1-a', 'kunyit-2-a'],
    });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'laut-draw2-a' }));
    expect(next.phase).toBe('roundOver');
    expect(ids(next.hands[1])).toEqual(['koral-draw2-a', 'kunyit-1-a', 'kunyit-2-a']);
    expect(next.scores).toEqual([23, 0]);
  });

  test('last card +4, challenge on: opponent may still challenge', () => {
    const state = table({
      rules: { challenge: true },
      hands: [['wild4-a'], ['koral-3-a']],
      top: 'laut-7-a',
      drawPile: [
        'kunyit-1-a',
        'kunyit-2-a',
        'kunyit-3-a',
        'kunyit-4-a',
        'kunyit-5-a',
        'kunyit-6-a',
      ],
    });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'wild4-a', color: 'plum' }));
    expect(next.phase).toBe('respond');
    expect(next.pending?.canChallenge).toBe(true);
  });

  test('last card +4 cannot be stacked on', () => {
    const state = table({
      rules: { challenge: true, stack: true },
      hands: [['wild4-a'], ['wild4-b']],
      top: 'laut-7-a',
      drawPile: ['kunyit-1-a', 'kunyit-2-a', 'kunyit-3-a', 'kunyit-4-a'],
    });
    const next = ok(apply(state, 0, { type: 'play', cardId: 'wild4-a', color: 'plum' }));
    expect(apply(next, 1, { type: 'play', cardId: 'wild4-b', color: 'laut' })).toEqual({
      ok: false,
      code: 'illegal_card',
    });
  });

  // Bluffing means still holding the active color. An empty hand holds nothing,
  // so a last-card +4 is always honest and "the round continues" never happens.
  test('last card +4 challenged: always honest, challenger draws 6, round is over', () => {
    const state = table({
      rules: { challenge: true },
      hands: [['wild4-a'], ['koral-3-a']],
      top: 'laut-7-a',
      drawPile: [
        'kunyit-1-a',
        'kunyit-2-a',
        'kunyit-3-a',
        'kunyit-4-a',
        'kunyit-5-a',
        'kunyit-6-a',
      ],
    });
    const next = play(state, [
      [0, { type: 'play', cardId: 'wild4-a', color: 'plum' }],
      [1, { type: 'challenge' }],
    ]);
    expect(next.phase).toBe('matchOver');
    expect(next.hands[1]).toHaveLength(7);
  });

  test('last card +4 accepted: opponent draws 4, round is over', () => {
    const state = table({
      rules: { challenge: true },
      hands: [['wild4-a'], ['koral-3-a']],
      top: 'laut-7-a',
      drawPile: ['kunyit-1-a', 'kunyit-2-a', 'kunyit-3-a', 'kunyit-4-a'],
    });
    const next = play(state, [
      [0, { type: 'play', cardId: 'wild4-a', color: 'plum' }],
      [1, { type: 'accept' }],
    ]);
    expect(next.phase).toBe('matchOver');
    expect(next.hands[1]).toHaveLength(5);
  });
});
