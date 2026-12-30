import { describe, expect, test } from 'vitest';
import { apply, canTeamUp, createGame, defaultRules, viewFor } from '../src/index';
import type { Rules, Seat } from '../src/index';
import { ok, play, table } from './helpers';

const rules: Rules = { ...defaultRules, teams: true };
const seed = [1, 2, 3, 4];
const twoTeams = [0, 1, 0, 1];

describe('making teams', () => {
  test('two teams take turns around the table', () => {
    const state = ok(apply(createGame(rules, seed, 6), 0, { type: 'nextRound' }));
    expect(state.teams).toEqual([0, 1, 0, 1, 0, 1]);
    expect(viewFor(state, 3).teams).toEqual(state.teams);
  });

  test('empty seats are skipped, so the teams still take turns', () => {
    const lobby = createGame(rules, seed, 6);
    const state = ok(apply(lobby, 0, { type: 'start', seats: [0, 2, 3, 5] }));
    expect([0, 2, 3, 5].map((seat) => state.teams?.[seat])).toEqual([0, 1, 0, 1]);
  });

  test('without the rule there are no teams', () => {
    const state = ok(apply(createGame(defaultRules, seed, 4), 0, { type: 'nextRound' }));
    expect(state.teams).toBeNull();
  });

  test('teams need four players or more, and an even number', () => {
    expect([2, 3, 4, 5, 6, 7, 8, 9, 10].filter(canTeamUp)).toEqual([4, 6, 8, 10]);
    const illegal = { ok: false, code: 'illegal_action' };
    expect(apply(createGame(rules, seed, 2), 0, { type: 'nextRound' })).toEqual(illegal);
    const lobby = createGame(rules, seed, 6);
    expect(apply(lobby, 0, { type: 'start', seats: [0, 1, 2, 3, 4] })).toEqual(illegal);
  });
});

describe('scoring with teams', () => {
  const lastCard = (overrides: Partial<Rules>) =>
    table({
      rules: { ...rules, ...overrides },
      teams: twoTeams,
      hands: [['laut-1-a'], ['koral-3-a'], ['koral-9-a', 'wild-a'], ['plum-4-a', 'plum-skip-a']],
      top: 'laut-7-a',
    });

  test('one player with no cards wins for the team, for the cards of the other team only', () => {
    const result = apply(lastCard({ match: 'points' }), 0, { type: 'play', cardId: 'laut-1-a' });
    const next = ok(result);
    expect(next.phase).toBe('roundOver');
    expect(next.scores).toEqual([27, 0, 27, 0]);
    expect(result.ok && result.events).toContainEqual({
      type: 'roundOver',
      winner: 0,
      points: 27,
    });
  });

  test('rounds won by different players of a team add up to the match', () => {
    const state = { ...lastCard({ match: 'bestOf3' }), scores: [1, 0, 1, 0] };
    const next = ok(apply(state, 0, { type: 'play', cardId: 'laut-1-a' }));
    expect(next.phase).toBe('matchOver');
    expect(next.scores).toEqual([2, 0, 2, 0]);
  });
});

describe('a team with one card left', () => {
  const forgot = () =>
    ok(
      apply(
        table({
          rules,
          teams: twoTeams,
          hands: [['laut-1-a', 'laut-2-a'], ['koral-3-a'], ['koral-4-a'], ['koral-5-a']],
          top: 'laut-7-a',
          drawPile: ['kunyit-1-a', 'kunyit-2-a'],
        }),
        0,
        { type: 'play', cardId: 'laut-1-a' },
      ),
    );

  test('a teammate cannot catch, and the chance stays open for the other team', () => {
    expect(apply(forgot(), 2, { type: 'catch' })).toEqual({ ok: false, code: 'illegal_action' });
    expect(play(forgot(), [[3, { type: 'catch' }]]).hands[0]).toHaveLength(3);
  });
});

describe('players leaving a team', () => {
  const state = () =>
    table({
      rules,
      teams: twoTeams,
      hands: [['laut-1-a'], ['koral-3-a'], ['koral-4-a'], ['koral-5-a']],
      top: 'laut-7-a',
      drawPile: ['kunyit-1-a', 'kunyit-2-a'],
    });

  test('a team plays on while it has someone left', () => {
    const next = ok(apply(state(), 1, { type: 'forfeit' }));
    expect(next.phase).toBe('turn');
    expect(next.out).toEqual([false, true, false, false]);
  });

  test('the other team wins the match when the last one of a team leaves', () => {
    const next = play(state(), [
      [1, { type: 'forfeit' }],
      [3, { type: 'forfeit' }],
    ]);
    expect(next.phase).toBe('matchOver');
    expect([0, 2] satisfies Seat[]).toContain(next.winner);
  });
});
