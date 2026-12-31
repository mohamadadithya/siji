import { describe, expect, test } from 'vitest';
import { apply, createGame, defaultRules, rankingOf, spectatorView, viewFor } from '../src/index';
import type { Action, GameState, Rules, Seat } from '../src/index';
import { ok, play, table } from './helpers';

const rules: Partial<Rules> = { duration: 5 };
const timeUp = (state: GameState) => ok(apply(state, state.turn, { type: 'timeUp' }));
const eventsOf = (state: GameState, seat: Seat, action: Action) => {
  const result = apply(state, seat, action);
  if (!result.ok) throw new Error(result.code);
  return result.events;
};
const draw: Action = { type: 'draw' };

// Seat 0 to move, holding 15 points; nothing fits, and the next card drawn is a 1.
const three = (overrides: Partial<Parameters<typeof table>[0]> = {}) =>
  table({
    rules,
    hands: [
      ['laut-3-a', 'laut-5-a', 'laut-7-a'],
      ['laut-2-a', 'wild4-a'],
      ['laut-9-a', 'laut-skip-a'],
    ],
    top: 'koral-8-a',
    drawPile: ['plum-1-a', 'plum-2-a', 'plum-3-a', 'plum-4-a', 'plum-5-a', 'plum-6-a'],
    ...overrides,
  });

describe('the match time is up', () => {
  test('the turn in progress is finished first, then the fewest points win', () => {
    const waiting = timeUp(three());
    expect(waiting.phase).toBe('turn');
    expect(viewFor(waiting, 1).timeUp).toBe(true);
    expect(spectatorView(waiting).timeUp).toBe(true);
    const over = ok(apply(waiting, 0, draw));
    expect(over).toMatchObject({ phase: 'matchOver', winner: 0 });
    expect(rankingOf(over).map(({ seat, pointsLeft }) => [seat, pointsLeft])).toEqual([
      [0, 16],
      [2, 29],
      [1, 62],
    ]);
  });

  test('calling Siji or catching does not finish the turn', () => {
    const state = timeUp(three({ hands: [['laut-3-a', 'laut-5-a'], ['wild4-a'], ['laut-9-a']] }));
    expect(ok(apply({ ...state, catchable: 1 }, 1, { type: 'call' })).phase).toBe('turn');
    expect(ok(apply({ ...state, catchable: 1 }, 2, { type: 'catch' })).phase).toBe('turn');
  });

  test('a drawn card that fits is still played or kept', () => {
    const state = timeUp(three({ drawPile: ['koral-1-a'] }));
    const drawn = ok(apply(state, 0, draw));
    expect(drawn.phase).toBe('drawn');
    expect(ok(apply(drawn, 0, { type: 'keep' })).phase).toBe('matchOver');
  });

  test('drawing until a card fits is one turn', () => {
    const state = timeUp(
      three({ rules: { ...rules, drawUntil: true }, drawPile: ['plum-1-a', 'koral-1-a'] }),
    );
    const once = ok(apply(state, 0, draw));
    expect(once.phase).toBe('turn');
    expect(
      play(once, [
        [0, draw],
        [0, { type: 'keep' }],
      ]).phase,
    ).toBe('matchOver');
  });

  test('a +2 is answered before the points count', () => {
    const state = timeUp(
      three({
        rules: { ...rules, stack: true },
        hands: [['koral-draw2-a', 'laut-9-a'], ['laut-8-a'], ['wild-a']],
      }),
    );
    const hit = ok(apply(state, 0, { type: 'play', cardId: 'koral-draw2-a' }));
    expect(hit.phase).toBe('respond');
    // The 8 and the two cards drawn, 1 and 2: more than the 9 of seat 0.
    expect(ok(apply(hit, 1, { type: 'accept' }))).toMatchObject({ phase: 'matchOver', winner: 0 });
  });

  test('a challenge that finds a bluff also ends the turn', () => {
    const state = timeUp(
      three({
        rules: { ...rules, challenge: true },
        hands: [['wild4-b', 'koral-1-a'], ['laut-8-a'], ['wild-a']],
      }),
    );
    const steps: [Seat, Action][] = [
      [0, { type: 'play', cardId: 'wild4-b', color: 'plum' }],
      [1, { type: 'challenge' }],
    ];
    expect(play(state, steps)).toMatchObject({ phase: 'matchOver', winner: 1 });
  });

  test('with two players a skip ends the turn, though the same player is next', () => {
    const state = timeUp(three({ hands: [['koral-skip-a', 'laut-1-a'], ['laut-9-a']] }));
    expect(ok(apply(state, 0, { type: 'play', cardId: 'koral-skip-a' }))).toMatchObject({
      phase: 'matchOver',
      winner: 0,
    });
  });

  test('an empty hand still wins', () => {
    const state = timeUp(three({ hands: [['koral-9-a'], ['laut-1-a']] }));
    const over = ok(apply(state, 0, { type: 'play', cardId: 'koral-9-a' }));
    expect(over).toMatchObject({ phase: 'matchOver', winner: 0 });
  });
});

describe('a tie when the time is up', () => {
  test('the fewest cards win', () => {
    const state = timeUp(three({ hands: [['laut-3-a'], ['laut-4-a'], ['wild-a']] }));
    // Seat 0 draws the 1: 4 points in two cards against 4 in one.
    expect(ok(apply(state, 0, draw)).winner).toBe(1);
  });

  test('still equal: play goes on, and counts again after every turn', () => {
    const state = timeUp(three({ hands: [['laut-3-a'], ['laut-1-a', 'laut-3-b'], ['wild-a']] }));
    expect(eventsOf(state, 0, draw)).toContainEqual({ type: 'tied' });
    const tied = ok(apply(state, 0, draw));
    expect(tied).toMatchObject({ phase: 'turn', turn: 1 });
    // Seat 1 draws the 2 and falls behind.
    expect(ok(apply(tied, 1, draw))).toMatchObject({ phase: 'matchOver', winner: 0 });
  });
});

describe('teams when the time is up', () => {
  const teams = [0, 1, 0, 1];
  const four = (hands: string[][], out = [false, false, false, false]) =>
    timeUp(three({ rules: { ...rules, teams: true }, teams, hands, out }));

  test('the points of a team are added up', () => {
    // 2 + 1 drawn + 40 against 9 + 20: the player with the fewest points is on the losing team.
    const state = four([['laut-2-a'], ['laut-9-a'], ['laut-draw2-a'], ['laut-skip-a']]);
    const over = ok(apply(state, 0, draw));
    expect(over.phase).toBe('matchOver');
    expect(over.teams?.[over.winner ?? 0]).toBe(1);
  });

  test('a team someone left counts per player, so leaving does not help', () => {
    // 9 + 1 drawn for one player, against 8 + 7 for two.
    const state = four([['laut-9-a'], ['laut-8-a'], [], ['laut-7-a']], [false, false, true, false]);
    expect(ok(apply(state, 0, draw)).winner).toBe(1);
  });
});

describe('where the match time applies', () => {
  test('only to a match of one round, and only once', () => {
    const illegal = { ok: false, code: 'illegal_action' };
    const attempt = (change: Partial<Rules>) =>
      apply(three({ rules: { ...rules, ...change } }), 0, { type: 'timeUp' });
    expect(attempt({ duration: 0 })).toEqual(illegal);
    expect(attempt({ match: 'bestOf3' })).toEqual(illegal);
    expect(attempt({ match: 'points' })).toEqual(illegal);
    expect(apply(timeUp(three()), 0, { type: 'timeUp' })).toEqual(illegal);
  });

  test('a new match starts with its time again', () => {
    const lobby = createGame({ ...defaultRules, ...rules }, [1, 2, 3, 4]);
    expect(lobby.timeUp).toBe(false);
    const started = timeUp(ok(apply(lobby, 0, { type: 'nextRound' })));
    const over = ok(apply(started, 0, { type: 'forfeit' }));
    expect(over).toMatchObject({ phase: 'matchOver', timeUp: true });
    expect(ok(apply(over, 0, { type: 'nextRound' })).timeUp).toBe(false);
  });
});
