import { describe, expect, test } from 'vitest';
import { apply, buildDeck, cardPoints, createGame, defaultRules } from '../src/index';
import type { GameState, Rules } from '../src/index';
import { card, ids, ok, play, table } from './helpers';

const rules: Rules = defaultRules;
const seed = [11, 22, 33, 44];
const total = (state: GameState) =>
  state.hands.flat().length + state.drawPile.length + state.discard.length;

describe('deck', () => {
  test('108 cards with unique ids', () => {
    const deck = buildDeck();
    expect(deck).toHaveLength(108);
    expect(new Set(deck.map((c) => c.id)).size).toBe(108);
  });

  test('each color: one 0, two of 1 to 9, two skips, two reverses, two +2', () => {
    const laut = buildDeck().filter((c) => c.color === 'laut');
    expect(laut).toHaveLength(25);
    expect(laut.filter((c) => c.face.kind === 'number' && c.face.value === 0)).toHaveLength(1);
    expect(laut.filter((c) => c.face.kind === 'number' && c.face.value === 9)).toHaveLength(2);
    expect(laut.filter((c) => c.face.kind === 'skip')).toHaveLength(2);
    expect(laut.filter((c) => c.face.kind === 'reverse')).toHaveLength(2);
    expect(laut.filter((c) => c.face.kind === 'draw2')).toHaveLength(2);
  });

  test('four wild and four wild +4 without a color', () => {
    const wild = buildDeck().filter((c) => c.color === null);
    expect(wild.filter((c) => c.face.kind === 'wild')).toHaveLength(4);
    expect(wild.filter((c) => c.face.kind === 'wild4')).toHaveLength(4);
  });

  test('card points: numbers at face value, skip and reverse 20, +2 40, wild 50, +4 60', () => {
    expect(cardPoints(card('laut-7-a'))).toBe(7);
    expect(cardPoints(card('laut-skip-a'))).toBe(20);
    expect(cardPoints(card('laut-reverse-a'))).toBe(20);
    expect(cardPoints(card('laut-draw2-a'))).toBe(40);
    expect(cardPoints(card('wild-a'))).toBe(50);
    expect(cardPoints(card('wild4-a'))).toBe(60);
  });
});

describe('starting a match', () => {
  test('a new room is in the lobby phase', () => {
    const state = createGame(rules, seed);
    expect(state.phase).toBe('lobby');
    expect(state.rev).toBe(0);
    expect(total(state)).toBe(108);
  });

  test('an rngState without four numbers is rejected', () => {
    expect(() => createGame(rules, [1, 2])).toThrow();
  });

  test('first round: 7 cards each, opening card is a number', () => {
    const state = ok(apply(createGame(rules, seed), 0, { type: 'nextRound' }));
    expect(state.phase).toBe('turn');
    expect(state.round).toBe(1);
    expect(state.hands[0]).toHaveLength(7);
    expect(state.hands[1]).toHaveLength(7);
    expect(state.discard).toHaveLength(1);
    expect(state.discard[0]?.face.kind).toBe('number');
    expect(state.activeColor).toBe(state.discard[0]?.color);
    expect(total(state)).toBe(108);
  });

  test('the shuffle depends only on rngState', () => {
    const deal = (rng: number[]) => ok(apply(createGame(rules, rng), 0, { type: 'nextRound' }));
    expect(deal(seed)).toEqual(deal(seed));
    expect(deal(seed).hands).not.toEqual(deal([5, 6, 7, 8]).hands);
  });

  test('the first player is picked at random', () => {
    const firsts = new Set(
      Array.from({ length: 20 }, (_, i) => {
        const state = ok(
          apply(createGame(rules, [i, i * 7, i * 13, 99]), 0, { type: 'nextRound' }),
        );
        return state.turn;
      }),
    );
    expect(firsts).toEqual(new Set([0, 1]));
  });

  test('a new round mid-round is rejected illegal_action', () => {
    const state = table({ hands: [['laut-1-a'], ['laut-2-a']], top: 'laut-7-a' });
    expect(apply(state, 0, { type: 'nextRound' })).toEqual({ ok: false, code: 'illegal_action' });
  });
});

describe('match length', () => {
  // A table with a full deck, so the next round can be dealt.
  function lastCard(match: Rules['match'], scores: [number, number] = [0, 0]): GameState {
    const fresh = ok(apply(createGame({ ...rules, match }, seed), 0, { type: 'nextRound' }));
    const top = fresh.discard[0];
    if (!top?.color) throw new Error('The opening card must have a color');
    const winning = fresh.drawPile.find((c) => c.color === top.color && c.face.kind === 'number');
    if (!winning) throw new Error('No matching card in the draw pile');
    return {
      ...fresh,
      turn: 0,
      scores,
      hands: [[winning], fresh.hands.flat()],
      drawPile: fresh.drawPile.filter((c) => c !== winning),
    };
  }

  const winRound = (state: GameState) => {
    const cardId = state.hands[0]?.[0]?.id ?? '';
    return ok(apply(state, 0, { type: 'play', cardId }));
  };

  test('single round: match is over when one player runs out of cards', () => {
    const next = winRound(lastCard('one'));
    expect(next.phase).toBe('matchOver');
    expect(next.winner).toBe(0);
  });

  test('best of 3: first round adds one, then the loser goes first', () => {
    const over = winRound(lastCard('bestOf3'));
    expect(over.phase).toBe('roundOver');
    expect(over.scores).toEqual([1, 0]);
    const second = ok(apply(over, 1, { type: 'nextRound' }));
    expect(second.round).toBe(2);
    expect(second.turn).toBe(1);
    expect(second.scores).toEqual([1, 0]);
    expect(total(second)).toBe(108);
  });

  test('best of 3: the second win ends the match', () => {
    const next = winRound(lastCard('bestOf3', [1, 1]));
    expect(next.phase).toBe('matchOver');
    expect(next.scores).toEqual([2, 1]);
    expect(next.winner).toBe(0);
  });

  test("to 500 points: round winner scores the opponent's remaining cards", () => {
    const state = lastCard('points');
    const expected = (state.hands[1] ?? []).reduce((sum, c) => sum + cardPoints(c), 0);
    const next = winRound(state);
    expect(next.phase).toBe('roundOver');
    expect(next.scores).toEqual([expected, 0]);
  });

  test('to 500 points: match is over when the total reaches 500', () => {
    const next = winRound(lastCard('points', [499, 0]));
    expect(next.phase).toBe('matchOver');
    expect(next.winner).toBe(0);
  });

  test('play again after the match: scores reset, the loser goes first', () => {
    const over = winRound(lastCard('bestOf3', [1, 0]));
    const again = ok(apply(over, 0, { type: 'nextRound' }));
    expect(again.phase).toBe('turn');
    expect(again.scores).toEqual([0, 0]);
    expect(again.round).toBe(1);
    expect(again.turn).toBe(1);
    expect(again.winner).toBeNull();
  });
});

describe('timeout', () => {
  test('normal turn: draw 1 and pass, even if the card fits', () => {
    const state = table({
      rules: { timer: 20 },
      hands: [['koral-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile: ['laut-3-a'],
    });
    const next = ok(apply(state, 0, { type: 'timeout' }));
    expect(next.hands[0]).toHaveLength(2);
    expect(next.turn).toBe(1);
    expect(next.phase).toBe('turn');
    expect(next.timeouts).toEqual([1, 0]);
  });

  test('draw until playable still draws 1', () => {
    const state = table({
      rules: { timer: 20, drawUntil: true },
      hands: [['koral-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile: ['kunyit-3-a', 'laut-3-a'],
    });
    expect(ok(apply(state, 0, { type: 'timeout' })).hands[0]).toHaveLength(2);
  });

  test('draw until playable, in the middle of drawing: draw 1 more and pass', () => {
    const state = table({
      rules: { timer: 20, drawUntil: true },
      hands: [['koral-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile: ['kunyit-3-a', 'laut-3-a'],
    });
    const next = play(state, [
      [0, { type: 'draw' }],
      [0, { type: 'timeout' }],
    ]);
    expect(ids(next.hands[0])).toEqual(['koral-1-a', 'kunyit-3-a', 'laut-3-a']);
    expect(next.turn).toBe(1);
    expect(next.phase).toBe('turn');
  });

  test('drawn card: kept', () => {
    const state = table({
      rules: { timer: 20 },
      hands: [['koral-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile: ['laut-3-a'],
    });
    const next = play(state, [
      [0, { type: 'draw' }],
      [0, { type: 'timeout' }],
    ]);
    expect(next.hands[0]).toHaveLength(2);
    expect(next.turn).toBe(1);
    expect(next.phase).toBe('turn');
  });

  test('hit by +2: draw all of them', () => {
    const state = table({
      rules: { timer: 20, stack: true },
      hands: [['laut-draw2-a', 'laut-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile: ['kunyit-1-a', 'kunyit-2-a'],
    });
    const next = play(state, [
      [0, { type: 'play', cardId: 'laut-draw2-a' }],
      [1, { type: 'timeout' }],
    ]);
    expect(next.hands[1]).toHaveLength(3);
    expect(next.turn).toBe(0);
  });

  test('three timeouts in a row: treated as having left, opponent wins', () => {
    const state = table({
      rules: { timer: 20 },
      hands: [['koral-1-a'], ['laut-2-a']],
      top: 'laut-7-a',
      drawPile: ['kunyit-1-a', 'kunyit-2-a', 'kunyit-3-a'],
    });
    const next = ok(apply({ ...state, timeouts: [2, 0] }, 0, { type: 'timeout' }));
    expect(next.phase).toBe('matchOver');
    expect(next.winner).toBe(1);
  });

  test("a player's own action resets the timeout count", () => {
    const state = table({
      rules: { timer: 20 },
      hands: [['laut-1-a', 'laut-3-a'], ['laut-2-a']],
      top: 'laut-7-a',
    });
    const next = ok(apply({ ...state, timeouts: [2, 1] }, 0, { type: 'play', cardId: 'laut-1-a' }));
    expect(next.timeouts).toEqual([0, 1]);
  });
});

describe('pause and leave', () => {
  const respond = () =>
    ok(
      apply(
        table({
          rules: { stack: true },
          hands: [['laut-draw2-a', 'laut-1-a'], ['laut-2-a']],
          top: 'laut-7-a',
          drawPile: ['kunyit-1-a', 'kunyit-2-a'],
        }),
        0,
        { type: 'play', cardId: 'laut-draw2-a' },
      ),
    );

  test('player disconnects during respond, then reconnects: back to respond', () => {
    const paused = ok(apply(respond(), 1, { type: 'pause' }));
    expect(paused.phase).toBe('paused');
    expect(paused.pausedFrom).toBe('respond');
    const resumed = ok(apply(paused, 1, { type: 'resume' }));
    expect(resumed.phase).toBe('respond');
    expect(resumed.pausedFrom).toBeNull();
    expect(resumed.pending).toEqual(respond().pending);
  });

  test('while paused, normal actions are rejected illegal_action', () => {
    const paused = ok(apply(respond(), 1, { type: 'pause' }));
    expect(apply(paused, 1, { type: 'accept' })).toEqual({ ok: false, code: 'illegal_action' });
    expect(apply(paused, 0, { type: 'call' })).toEqual({ ok: false, code: 'illegal_action' });
  });

  test('resuming without a pause is rejected illegal_action', () => {
    expect(apply(respond(), 0, { type: 'resume' })).toEqual({ ok: false, code: 'illegal_action' });
  });

  test('ending the match after a pause: the seat that left loses', () => {
    const paused = ok(apply(respond(), 1, { type: 'pause' }));
    const over = ok(apply(paused, 1, { type: 'forfeit' }));
    expect(over.phase).toBe('matchOver');
    expect(over.winner).toBe(0);
  });
});

describe('state version', () => {
  test('every accepted action raises rev by one', () => {
    const state = table({ hands: [['laut-1-a', 'laut-3-a'], ['laut-2-a']], top: 'laut-7-a' });
    expect(ok(apply(state, 0, { type: 'play', cardId: 'laut-1-a', rev: 1 })).rev).toBe(2);
  });

  test('an action sent twice with the same rev: the second is rejected stale_rev', () => {
    const state = table({
      hands: [['laut-1-a', 'laut-3-a', 'laut-4-a'], ['laut-2-a']],
      top: 'laut-7-a',
    });
    const action = { type: 'play', cardId: 'laut-3-a', rev: 1 } as const;
    const first = ok(apply({ ...state, turn: 0 }, 0, { type: 'play', cardId: 'laut-1-a', rev: 1 }));
    expect(apply({ ...first, turn: 0 }, 0, action)).toEqual({ ok: false, code: 'stale_rev' });
  });
});
