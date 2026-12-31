import { describe, expect, test } from 'vitest';
import {
  apply,
  buildDeck,
  defaultRules,
  groupPunishmentCards,
  punishmentCards,
  viewFor,
} from '../src/index';
import type { GameState, Rules } from '../src/index';
import { ok, play, table } from './helpers';

const illegal = { ok: false, code: 'illegal_action' };
const ending = (setup: { hands: string[][]; rules?: Partial<Rules>; teams?: number[] }) =>
  table({
    ...setup,
    rules: { ...defaultRules, punishment: true, ...setup.rules },
    top: 'laut-7-a',
  });
const win = (state: GameState) => ok(apply(state, 0, { type: 'play', cardId: 'laut-1-a' }));
const waiting = (...seats: number[]) => ({ seats, kind: null, card: null, swapped: false });

describe('who is punished once the match is over', () => {
  test('the last place, and everyone at the table knows', () => {
    const over = win(ending({ hands: [['laut-1-a'], ['wild-a'], ['koral-3-a']] }));
    expect(over.phase).toBe('matchOver');
    expect(over.punishments).toEqual([waiting(1)]);
    expect(viewFor(over, 2).punishments).toEqual(over.punishments);
  });

  test('a tie for last place punishes each of them', () => {
    const over = win(ending({ hands: [['laut-1-a'], ['koral-9-a'], ['plum-9-a'], ['laut-2-a']] }));
    expect(over.punishments).toEqual([waiting(1), waiting(2)]);
  });

  test('the losing team is punished together', () => {
    const hands = [['laut-1-a'], ['wild-a'], ['koral-3-a'], ['koral-4-a']];
    const over = win(ending({ hands, teams: [0, 1, 0, 1], rules: { teams: true } }));
    expect(over.punishments).toEqual([waiting(1, 3)]);
  });

  test('not a player who was already out', () => {
    const state = ending({ hands: [['laut-1-a'], ['wild-a'], []] });
    expect(win({ ...state, out: [false, false, true] }).punishments).toEqual([waiting(1)]);
  });

  test('nobody after a round that does not end the match, or without the rule', () => {
    const hands = [['laut-1-a'], ['wild-a']];
    expect(win(ending({ hands, rules: { match: 'bestOf3' } })).punishments).toBeNull();
    expect(win(ending({ hands, rules: { punishment: false } })).punishments).toBeNull();
  });

  test('a new match clears it', () => {
    const over = { ...win(ending({ hands: [['laut-1-a'], ['wild-a']] })), drawPile: buildDeck() };
    expect(ok(apply(over, 0, { type: 'nextRound' })).punishments).toBeNull();
  });
});

describe('taking the punishment', () => {
  const over = () => win(ending({ hands: [['laut-1-a'], ['wild-a']] }));

  test('the punished player picks a kind and gets a card; nobody else can pick', () => {
    const pick = { type: 'punish', index: 0, kind: 'brave' } as const;
    expect(apply(over(), 0, pick)).toEqual(illegal);
    const picked = ok(apply(over(), 1, pick)).punishments?.[0];
    expect(picked).toMatchObject({ kind: 'brave', swapped: false });
    expect(picked?.card).toBeGreaterThanOrEqual(0);
    expect(picked?.card).toBeLessThan(punishmentCards);
  });

  test('the kind stays, and the card can be swapped once for another', () => {
    const picked = ok(apply(over(), 1, { type: 'punish', index: 0, kind: 'honest' }));
    expect(apply(picked, 1, { type: 'punish', index: 0, kind: 'brave' })).toEqual(illegal);
    expect(apply(picked, 0, { type: 'swapCard', index: 0 })).toEqual(illegal);
    const swapped = ok(apply(picked, 1, { type: 'swapCard', index: 0 }));
    expect(swapped.punishments?.[0]).toMatchObject({ kind: 'honest', swapped: true });
    expect(swapped.punishments?.[0]?.card).not.toBe(picked.punishments?.[0]?.card);
    expect(apply(swapped, 1, { type: 'swapCard', index: 0 })).toEqual(illegal);
  });

  test('two punished players never get the same card', () => {
    const tied = ending({ hands: [['laut-1-a'], ['koral-9-a'], ['plum-9-a']] });
    for (let seed = 1; seed <= 200; seed++) {
      const next = play(win({ ...tied, rngState: [seed, 2, 3, 4] }), [
        [1, { type: 'punish', index: 0, kind: 'brave' }],
        [2, { type: 'punish', index: 1, kind: 'brave' }],
      ]);
      expect(next.punishments?.[0]?.card).not.toBe(next.punishments?.[1]?.card);
    }
  });

  test('two players never get a card that needs a group, and three do', () => {
    const drawn = (state: GameState) =>
      Array.from({ length: 300 }, (_, seed) => {
        const over = win({ ...state, rngState: [1, 2, 3, seed * 0x9e3779b1] });
        const picked = ok(apply(over, 1, { type: 'punish', index: 0, kind: 'honest' }));
        return picked.punishments?.[0]?.card ?? -1;
      });
    const forTwo = punishmentCards - groupPunishmentCards;
    const two = ending({ hands: [['laut-1-a'], ['wild-a']] });
    expect(Math.max(...drawn(two))).toBe(forTwo - 1);
    const left = {
      ...ending({ hands: [['laut-1-a'], ['wild-a'], []] }),
      out: [false, false, true],
    };
    expect(Math.max(...drawn(left))).toBe(forTwo - 1);
    const three = ending({ hands: [['laut-1-a'], ['wild-a'], ['koral-3-a']] });
    expect(Math.max(...drawn(three))).toBe(punishmentCards - 1);
  });

  test('swapping needs a card first, and none of it works during a match', () => {
    expect(apply(over(), 1, { type: 'swapCard', index: 0 })).toEqual(illegal);
    expect(apply(over(), 1, { type: 'punish', index: 5, kind: 'brave' })).toEqual(illegal);
    const playing = ending({ hands: [['laut-1-a'], ['wild-a']] });
    expect(apply(playing, 1, { type: 'punish', index: 0, kind: 'brave' })).toEqual(illegal);
  });
});
