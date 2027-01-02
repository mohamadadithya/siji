import { describe, expect, test } from 'vitest';
import {
  apply,
  buildDeck,
  cardPoints,
  createGame,
  crowdChallenges,
  crowdSize,
  dareChallenges,
  defaultRules,
  duelChallenges,
  playableCardIds,
  remoteCrowdChallenges,
  remoteDareChallenges,
  remoteDuelChallenges,
  spectatorView,
  viewFor,
} from '../src/index';
import type { Action, GameState, Judge, Rules, Seat } from '../src/index';
import { card, ids, ok, play, table } from './helpers';

const illegal = { ok: false, code: 'illegal_action' };
const drawPile = ['kunyit-1-a', 'kunyit-2-a', 'kunyit-3-a', 'kunyit-4-a', 'kunyit-5-a'];

// Four players; seat 0 is about to dare seat 1, so 2 and 3 are the jury.
type More = { judge?: Judge | null; [other: string]: unknown };
const before = (
  hands: string[][] = [],
  rules: Partial<Rules> = {},
  { judge = null, ...more }: More = {},
): GameState => ({
  ...table({
    hands: [
      ['dare-a', 'koral-1-a', 'koral-2-a'],
      ['plum-1-a', 'plum-2-a', 'plum-3-a'],
      ['laut-1-a', 'laut-2-a'],
      ['laut-3-a', 'laut-4-a'],
    ].map((hand, seat) => hands[seat] ?? hand),
    top: 'laut-7-a',
    drawPile,
    rules: { dare: 'together', ...rules },
    ...more,
  }),
  judge,
});
const dare = (state = before()) =>
  ok(apply(state, state.turn, { type: 'play', cardId: 'dare-a', color: 'plum' }));
const answer = (state: GameState, brave: boolean) =>
  ok(apply(state, state.turn, { type: 'answerDare', brave }));
const judging = (state = before()) => answer(dare(state), true);
const vote = (state: GameState, seat: Seat, success: boolean) =>
  apply(state, seat, { type: 'vote', success, challenge: state.dare?.challenge ?? -1 });
// Seats 2 and 3 are out, which leaves the player who dares and the one who is dared. Seat 2 went
// to someone who only judges.
const two = { out: [false, false, true, true], judge: { seat: 2 as Seat, away: false } };
const succeeded = (state = before()) => ok(vote(judging(state), 2, true));

describe('the WANI! cards', () => {
  const started = (rules: Partial<Rules>, seats: Seat[]) => {
    const game = createGame({ ...defaultRules, ...rules }, [1, 2, 3, 4], 5);
    return ok(apply(game, 0, { type: 'start', seats }));
  };
  const count = (state: GameState) =>
    [...state.hands.flat(), ...state.drawPile, ...state.discard].filter(
      ({ face }) => face.kind === 'dare',
    ).length;

  test('four extra wild cards, 50 points each', () => {
    const deck = buildDeck(true);
    expect(deck).toHaveLength(112);
    expect(deck.filter(({ face }) => face.kind === 'dare').map(({ color }) => color)).toEqual(
      Array(4).fill(null),
    );
    expect(cardPoints(card('dare-a'))).toBe(50);
  });

  test('are in the deck only with the rule, and without teams', () => {
    expect(count(started({ dare: 'together' }, [0, 1, 2]))).toBe(4);
    expect(count(started({ dare: 'remote' }, [0, 1, 2, 3]))).toBe(4);
    expect(count(started({ dare: 'off' }, [0, 1, 2]))).toBe(0);
    expect(count(started({ dare: 'together', teams: true }, [0, 1, 2, 3]))).toBe(0);
  });

  test('come and go with the rules of the next match', () => {
    const first = { ...started({ dare: 'together' }, [0, 1, 2]), phase: 'matchOver' as const };
    const off = ok(apply(first, 0, { type: 'setRules', rules: defaultRules }));
    const second = ok(apply(off, 0, { type: 'start', seats: [0, 1, 2] }));
    expect(count(second)).toBe(0);
    expect(second.hands.flat().length + second.drawPile.length + second.discard.length).toBe(108);
  });

  test('can always be played, but need a color', () => {
    const state = before();
    expect(playableCardIds(viewFor(state, 0))).toContain('dare-a');
    expect(apply(state, 0, { type: 'play', cardId: 'dare-a' })).toEqual(illegal);
  });

  test('cannot be stacked on a +2', () => {
    const state = before(
      [
        ['laut-draw2-a', 'laut-5-a'],
        ['dare-a', 'plum-1-a'],
      ],
      { stack: true },
    );
    const hit = ok(apply(state, 0, { type: 'play', cardId: 'laut-draw2-a' }));
    expect(apply(hit, 1, { type: 'play', cardId: 'dare-a', color: 'plum' })).toEqual({
      ok: false,
      code: 'illegal_card',
    });
  });
});

describe('daring', () => {
  test('dares the next player, and everyone reads the challenge', () => {
    const state = dare();
    expect(state).toMatchObject({ phase: 'dared', turn: 1, activeColor: 'plum' });
    expect(state.dare).toMatchObject({ from: 0, votes: [null, null, null, null] });
    const seen = { challenge: state.dare?.challenge, from: 0, voted: [false, false, false, false] };
    expect(viewFor(state, 1).dare).toEqual(seen);
    expect(spectatorView(state).dare).toEqual(seen);
  });

  test('follows the direction of play', () => {
    expect(dare(before([], {}, { direction: -1 })).turn).toBe(3);
  });

  test('the last card wins the round without a dare', () => {
    const state = dare(before([['dare-a']]));
    expect(state).toMatchObject({ phase: 'matchOver', winner: 0, dare: null });
  });

  test('with two players someone else judges, and their one vote decides', () => {
    const state = judging(before([], {}, two));
    for (const seat of [0, 1, 3] as const) expect(vote(state, seat, true)).toEqual(illegal);
    expect(ok(vote(state, 2, true))).toMatchObject({ phase: 'reward', turn: 1 });
    const failed = ok(vote(state, 2, false));
    expect(failed).toMatchObject({ phase: 'turn', turn: 0, dare: null });
    expect(failed.hands[1]).toHaveLength(7);
    // Not judging in time favors the player who was dared.
    expect(ok(apply(state, 1, { type: 'timeout' })).phase).toBe('reward');
  });

  test('no card can be played or drawn until it is over', () => {
    for (const state of [dare(), judging()]) {
      expect(apply(state, 1, { type: 'draw' })).toEqual(illegal);
      expect(playableCardIds(viewFor(state, 1))).toEqual([]);
    }
  });
});

describe('answering', () => {
  test('refusing draws two and passes the turn', () => {
    const state = answer(dare(), false);
    expect(state).toMatchObject({ phase: 'turn', turn: 2, dare: null });
    expect(state.hands[1]).toHaveLength(5);
  });

  test('daring opens the vote, and only the dared player answers', () => {
    expect(judging()).toMatchObject({ phase: 'judging', turn: 1 });
    expect(apply(dare(), 2, { type: 'answerDare', brave: true })).toEqual({
      ok: false,
      code: 'not_your_turn',
    });
    expect(apply(judging(), 1, { type: 'answerDare', brave: false })).toEqual(illegal);
  });
});

describe('voting', () => {
  test('only the jury votes, once each, on the challenge at hand', () => {
    const state = judging();
    expect(vote(state, 0, false)).toEqual(illegal);
    expect(vote(state, 1, true)).toEqual(illegal);
    const late = { type: 'vote', success: true, challenge: -1 } as const;
    expect(apply(state, 2, late)).toEqual(illegal);
    const once = ok(vote(state, 2, false));
    expect(once.phase).toBe('judging');
    expect(vote(once, 2, true)).toEqual(illegal);
    expect(vote(dare(), 2, true)).toEqual(illegal);
  });

  test('a vote stays secret until it is settled', () => {
    const state = ok(vote(judging(), 2, false));
    for (const view of [viewFor(state, 0), viewFor(state, 3), spectatorView(state)]) {
      expect(view.dare?.voted).toEqual([false, false, true, false]);
      expect(JSON.stringify(view)).not.toContain('votes');
    }
    const result = vote(judging(), 2, false);
    expect(result.ok && result.events).toEqual([{ type: 'voted', seat: 2 }]);
  });

  test('half the jury is enough to succeed, more than half to fail', () => {
    expect(succeeded().phase).toBe('reward');
    const failed = ok(vote(ok(vote(judging(), 2, false)), 3, false));
    expect(failed).toMatchObject({ phase: 'turn', turn: 2, dare: null });
    expect(failed.hands[1]).toHaveLength(7);
    // One against one is a tie, which favors the player who dared.
    expect(ok(vote(ok(vote(judging(), 2, false)), 3, true)).phase).toBe('reward');
  });

  test('when the time is up, the votes cast decide, and nobody is blamed', () => {
    const none = ok(apply(judging(), 1, { type: 'timeout' }));
    expect(none).toMatchObject({ phase: 'reward', turn: 1 });
    expect(none.timeouts).toEqual([0, 0, 0, 0]);
    const against = ok(apply(ok(vote(judging(), 2, false)), 1, { type: 'timeout' }));
    expect(against.phase).toBe('turn');
    expect(against.hands[1]).toHaveLength(7);
  });
});

describe('the reward', () => {
  test('drops any one card under the pile, which changes nothing else', () => {
    const state = succeeded();
    expect(playableCardIds(viewFor(state, 1))).toEqual(ids(state.hands[1]));
    const next = ok(apply(state, 1, { type: 'dropCard', cardId: 'plum-2-a' }));
    expect(ids(next.hands[1])).toEqual(['plum-1-a', 'plum-3-a']);
    expect(next).toMatchObject({ phase: 'turn', turn: 2, activeColor: 'plum', dare: null });
    expect(next.discard.at(-1)?.id).toBe('dare-a');
    expect(next.discard[0]?.id).toBe('plum-2-a');
  });

  test('only for the dared player, and only a card in hand', () => {
    const state = succeeded();
    expect(apply(state, 2, { type: 'dropCard', cardId: 'laut-1-a' })).toEqual({
      ok: false,
      code: 'not_your_turn',
    });
    expect(apply(state, 1, { type: 'dropCard', cardId: 'laut-1-a' })).toEqual({
      ok: false,
      code: 'illegal_card',
    });
    expect(apply(dare(), 1, { type: 'dropCard', cardId: 'plum-1-a' })).toEqual(illegal);
  });

  test('never wins the round: a last card is kept', () => {
    const state = succeeded(before([before().hands[0]?.map(({ id }) => id) ?? [], ['plum-1-a']]));
    expect(state).toMatchObject({ phase: 'turn', turn: 2, dare: null });
    expect(ids(state.hands[1])).toEqual(['plum-1-a']);
  });

  test('down to one card, the player must say Siji and can be caught', () => {
    const state = succeeded(
      before([before().hands[0]?.map(({ id }) => id) ?? [], ['plum-1-a', 'plum-2-a']]),
    );
    const one = ok(apply(state, 1, { type: 'dropCard', cardId: 'plum-1-a' }));
    expect(one.catchable).toBe(1);
    expect(ok(apply(one, 1, { type: 'call' })).called[1]).toBe(true);
    expect(ok(apply(one, 3, { type: 'catch' })).hands[1]).toHaveLength(3);
  });
});

describe('time and leaving', () => {
  test('a timeout refuses the dare, or gives up the reward', () => {
    const refused = ok(apply(dare(), 1, { type: 'timeout' }));
    expect(refused).toMatchObject({ phase: 'turn', turn: 2, timeouts: [0, 1, 0, 0] });
    expect(refused.hands[1]).toHaveLength(5);
    const kept = ok(apply(succeeded(), 1, { type: 'timeout' }));
    expect(kept).toMatchObject({ phase: 'turn', turn: 2, timeouts: [0, 1, 0, 0] });
    expect(kept.hands[1]).toHaveLength(3);
  });

  test('the dared player leaving ends the dare', () => {
    for (const state of [dare(), judging(), succeeded()]) {
      const next = ok(apply(state, 1, { type: 'forfeit' }));
      expect(next).toMatchObject({ phase: 'turn', turn: 2, dare: null });
    }
  });

  test('the dare goes on without the player who played it', () => {
    expect(ok(apply(judging(), 0, { type: 'forfeit' }))).toMatchObject({
      phase: 'judging',
      turn: 1,
    });
  });

  test('a juror leaving can settle the vote', () => {
    const one = ok(vote(judging(), 2, false));
    const next = ok(apply(one, 3, { type: 'forfeit' }));
    expect(next).toMatchObject({ phase: 'turn', turn: 2, dare: null });
    expect(next.hands[1]).toHaveLength(7);
  });

  test('also when it happens during a pause, once play goes on', () => {
    const paused = ok(apply(ok(vote(judging(), 2, false)), 0, { type: 'pause' }));
    const left = ok(apply(paused, 3, { type: 'forfeit' }));
    expect(left.phase).toBe('paused');
    expect(ok(apply(left, 0, { type: 'resume' }))).toMatchObject({ phase: 'turn', turn: 2 });
  });

  test('once the whole jury has left, the card was an ordinary wild card after all', () => {
    const steps: [Seat, Action][] = [
      [2, { type: 'forfeit' }],
      [3, { type: 'forfeit' }],
    ];
    const ordinary = { phase: 'turn', turn: 1, activeColor: 'plum', dare: null };
    for (const state of [dare(), judging()]) {
      const next = play(state, steps);
      expect(next).toMatchObject(ordinary);
      expect(next.hands[1]).toHaveLength(3);
    }
    const paused = play(ok(apply(judging(), 0, { type: 'pause' })), steps);
    expect(paused.phase).toBe('paused');
    expect(ok(apply(paused, 0, { type: 'resume' }))).toMatchObject(ordinary);
  });
});

describe('someone who only judges', () => {
  const duel = (judge?: Judge) => {
    const game = createGame({ ...defaultRules, dare: 'together' }, [1, 2, 3, 4], 2);
    return apply(game, 0, { type: 'start', seats: [0, 1], ...(judge ? { judge } : {}) });
  };
  const judge = { seat: 2, away: false } as const;

  test('two players cannot start without them', () => {
    expect(duel()).toEqual(illegal);
    expect(ok(duel(judge))).toMatchObject({ phase: 'turn', judge });
    const game = createGame({ ...defaultRules, dare: 'together' }, [1, 2, 3, 4], 4);
    expect(apply(game, 0, { type: 'start', seats: [0, 3] })).toEqual(illegal);
    expect(ok(apply(game, 0, { type: 'start', seats: [0, 1, 3] })).judge).toBeNull();
  });

  test('may sit past the seats of the game, and can do nothing but judge', () => {
    const hands = [
      ['dare-a', 'koral-1-a', 'koral-2-a'],
      ['plum-1-a', 'plum-2-a', 'plum-3-a'],
    ];
    const rules = { ...defaultRules, dare: 'together' as const };
    const state = { ...table({ hands, top: 'laut-7-a', drawPile, rules }), judge };
    const tries: Action[] = [
      { type: 'draw' },
      { type: 'call' },
      { type: 'catch' },
      { type: 'forfeit' },
    ];
    for (const action of tries) {
      expect(apply({ ...state, catchable: 0 }, 2, action)).toEqual(illegal);
    }
    // They see what a spectator sees: no cards.
    const { revealed, ...seen } = viewFor(state, 2);
    expect(seen).toMatchObject({ seat: 2, hand: [], handCounts: [3, 3], judge });
    expect(revealed).toBeNull();
    const judged = ok(vote(judging(state), 2, false));
    expect(judged).toMatchObject({ phase: 'turn', turn: 0 });
    expect(judged.hands[1]).toHaveLength(7);
  });

  test('while they are away or gone, a WANI! card is an ordinary wild card', () => {
    for (const nobody of [{ ...judge, away: true }, null]) {
      const state = before([], {}, { ...two, judge: nobody });
      const next = dare(state);
      expect(next).toMatchObject({ phase: 'turn', turn: 1, activeColor: 'plum', dare: null });
      const back = ok(apply(state, 0, { type: 'judge', judge }));
      expect(dare(back).phase).toBe('dared');
    }
  });

  test('leaving during a dare ends it, and the dared player has an ordinary turn', () => {
    const state = before([], {}, two);
    for (const current of [dare(state), judging(state)]) {
      const next = ok(apply(current, 1, { type: 'judge', judge: null }));
      expect(next).toMatchObject({ phase: 'turn', turn: 1, dare: null, judge: null });
    }
    // The reward is already theirs.
    const won = ok(vote(judging(state), 2, true));
    expect(ok(apply(won, 1, { type: 'judge', judge: null })).phase).toBe('reward');
  });
});

describe('which challenge', () => {
  const challenges = (rules: Partial<Rules>, count: number, more = {}) => {
    let state = before([], rules, more);
    return Array.from({ length: count }, () => {
      const dared = dare(state);
      state = { ...before([], rules, more), daresSeen: dared.daresSeen, rngState: dared.rngState };
      return dared.dare?.challenge ?? -1;
    });
  };

  test('none comes back before all have been played, and never twice in a row', () => {
    const drawn = challenges({}, dareChallenges * 3);
    expect(new Set(drawn.slice(0, dareChallenges)).size).toBe(dareChallenges);
    drawn.forEach((challenge, index) => expect(challenge).not.toBe(drawn[index - 1]));
  });

  test('from afar, only the ones that work in the chat', () => {
    const drawn = challenges({ dare: 'remote' }, remoteDareChallenges * 2);
    expect(new Set(drawn).size).toBe(remoteDareChallenges);
    expect(Math.max(...drawn)).toBeLessThan(remoteDareChallenges);
  });

  test.each([
    ['together', duelChallenges],
    ['remote', remoteDuelChallenges],
  ] as const)('two players have their own, %s', (kind, count) => {
    const drawn = challenges({ dare: kind }, count * 2, two);
    expect(new Set(drawn).size).toBe(count);
    expect(Math.min(...drawn)).toBe(dareChallenges);
    expect(Math.max(...drawn)).toBe(dareChallenges + count - 1);
  });

  test.each([
    ['together', dareChallenges, crowdChallenges],
    ['remote', remoteDareChallenges, remoteCrowdChallenges],
  ] as const)('a crowd gets more on top of the regular ones, %s', (kind, regular, extra) => {
    const hands = Array.from({ length: crowdSize }, (_, seat) => [`laut-${seat}-a`, 'wild-a']);
    hands[0] = ['dare-a', 'koral-1-a', 'koral-2-a'];
    const crowd = { hands, out: hands.map(() => false) };
    const count = regular + extra;
    const drawn = new Set(challenges({ dare: kind }, count, crowd));
    expect(drawn.size).toBe(count);
    const first = dareChallenges + duelChallenges;
    const own = [...drawn].filter((challenge) => challenge >= first);
    expect(own).toHaveLength(extra);
    expect([...drawn].filter((challenge) => challenge < regular)).toHaveLength(regular);
  });
});

test('a room saved before the rule existed goes on without it', () => {
  const now = before([['laut-1-a', 'koral-1-a']]);
  const missing = { dare: undefined, daresSeen: undefined };
  const state = { ...now, ...missing, rules: { ...now.rules, dare: undefined } } as never;
  expect(viewFor(state, 0).dare).toBeNull();
  const next = ok(apply(state, 0, { type: 'play', cardId: 'laut-1-a' }));
  expect(next).toMatchObject({ phase: 'turn', turn: 1, dare: null, daresSeen: [] });
});
