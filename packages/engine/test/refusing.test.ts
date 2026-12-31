import { describe, expect, test } from 'vitest';
import {
  apply,
  buildDishDeck,
  createGame,
  defaultRules,
  dishPoints,
  effectOf,
  fullness,
  rankingOf,
  spectatorView,
  viewFor,
} from '../src/index';
import type { Action, GameState, Rules, Seat } from '../src/index';
import { card, ids, ok, play, table } from './helpers';

const illegalAction = { ok: false, code: 'illegal_action' };
const illegalCard = { ok: false, code: 'illegal_card' };

type Setup = {
  plates: [id: string, tea: number][];
  taken: string[][];
  tea?: number[];
  drawPile?: string[];
  shouted?: boolean[];
  forced?: boolean;
  turn?: Seat;
  rules?: Partial<Rules>;
};
function dishes({ plates, taken, drawPile = [], turn = 0, rules = {}, ...rest }: Setup): GameState {
  return {
    ...table({
      hands: taken.map(() => []),
      drawPile,
      top: 'koral-1-a',
      turn,
      rules: { game: 'nolak', ...rules },
    }),
    discard: [],
    plates: plates.map(([id, tea]) => ({ card: card(id), tea })),
    taken: taken.map((cards) => cards.map(card)),
    tea: rest.tea ?? taken.map(() => 7),
    shouted: rest.shouted ?? taken.map(() => false),
    forced: rest.forced ?? false,
  };
}
const take = (cardId: string): Action => ({ type: 'take', cardId });
const refuse = (cardId: string): Action => ({ type: 'refuse', cardId });
const force: Action = { type: 'force' };
const plateIds = (state: GameState) => state.plates.map((plate) => [plate.card.id, plate.tea]);
const pile = ['plum-10-a', 'plum-9-a', 'plum-8-a'];

describe('how full a player is', () => {
  const points = (...cards: string[]) => dishPoints(cards.map(card));

  test('a run in one color counts its lowest card only', () => {
    expect(points()).toBe(0);
    expect(points('laut-4-a', 'laut-5-a', 'laut-6-a')).toBe(4);
    expect(points('laut-6-a', 'laut-4-a')).toBe(10);
    expect(points('laut-4-a', 'koral-5-a')).toBe(9);
    expect(points('laut-9-a', 'laut-10-a', 'laut-1-a', 'laut-2-a')).toBe(10);
  });

  test('every tea takes one off, below zero too', () => {
    expect(fullness(['laut-4-a'].map(card), 3)).toBe(1);
    expect(fullness([], 7)).toBe(-7);
  });

  test('the effect of a plate: its card within the runs, minus its tea', () => {
    const mine = ['laut-4-a', 'laut-6-a'].map(card);
    const effect = (id: string, tea: number) => effectOf(mine, { card: card(id), tea });
    expect(effect('koral-9-a', 2)).toBe(7);
    expect(effect('laut-7-a', 2)).toBe(-2);
    expect(effect('laut-5-a', 0)).toBe(-6); // joins 4 and 6
    expect(effect('laut-3-a', 0)).toBe(-1);
  });
});

describe('the start of a round', () => {
  const start = (players: number) =>
    ok(
      apply(createGame({ ...defaultRules, game: 'nolak' }, [1, 2, 3, 4], players), 0, {
        type: 'nextRound',
      }),
    );

  test('the deck: 1 to 10 once in every color', () => {
    const deck = buildDishDeck();
    expect(new Set(deck.map(({ id }) => id)).size).toBe(40);
    const total = deck.reduce(
      (sum, { face }) => sum + (face.kind === 'number' ? face.value : 0),
      0,
    );
    expect(total).toBe(4 * 55);
  });

  test.each([
    [2, 24],
    [3, 4],
    [10, 4],
  ])('%i players: two plates with a tea, 7 teas each and %i cards aside', (players, aside) => {
    const state = start(players);
    expect(state.plates.map(({ tea }) => tea)).toEqual([1, 1]);
    expect(state.aside).toHaveLength(aside);
    expect(state.drawPile).toHaveLength(40 - aside - 2);
    expect(state.tea).toEqual(Array.from({ length: players }, () => 7));
    expect(state.hands.flat()).toEqual([]);
    expect(state.taken.flat()).toEqual([]);
    expect(state).toMatchObject({ phase: 'turn', forced: false, discard: [] });
  });

  test('a second round deals all 40 cards again', () => {
    const over = ok(
      apply(
        dishes({
          rules: { match: 'bestOf3' },
          plates: [
            ['koral-1-a', 0],
            ['koral-2-a', 0],
          ],
          taken: [['laut-1-a'], ['laut-2-a', 'laut-9-a']],
          tea: [0, 3],
          shouted: [true, true],
        }),
        0,
        take('koral-1-a'),
      ),
    );
    expect(over).toMatchObject({ phase: 'roundOver', winner: 0, scores: [1, 0] });
    const next = ok(apply(over, 0, { type: 'nextRound' }));
    expect(next).toMatchObject({ round: 2, tea: [7, 7], shouted: [false, false] });
    expect(next.taken).toEqual([[], []]);
  });
});

describe('a turn', () => {
  const example = (rest: Partial<Setup> = {}) =>
    dishes({
      plates: [
        ['laut-6-a', 2],
        ['koral-9-a', 0],
      ],
      taken: [['laut-4-a', 'laut-5-a'], [], []],
      drawPile: pile,
      ...rest,
    });

  test('taking a plate brings its card and tea, and a new card without tea', () => {
    const result = apply(example(), 0, take('laut-6-a'));
    const state = ok(result);
    expect(ids(state.taken[0])).toEqual(['laut-4-a', 'laut-5-a', 'laut-6-a']);
    expect(state.tea).toEqual([9, 7, 7]);
    expect(plateIds(state)).toEqual([
      ['plum-10-a', 0],
      ['koral-9-a', 0],
    ]);
    expect(state.turn).toBe(1);
    expect(result.ok && result.events).toEqual([
      { type: 'took', seat: 0, card: card('laut-6-a'), tea: 2 },
      { type: 'served', card: card('plum-10-a') },
    ]);
  });

  test('refusing puts one tea on the chosen plate', () => {
    const result = apply(example(), 0, refuse('koral-9-a'));
    const state = ok(result);
    expect(state.tea).toEqual([6, 7, 7]);
    expect(plateIds(state)).toEqual([
      ['laut-6-a', 2],
      ['koral-9-a', 1],
    ]);
    expect(state.turn).toBe(1);
    expect(result.ok && result.events).toEqual([
      { type: 'refused', seat: 0, card: card('koral-9-a') },
    ]);
  });

  test('without tea a player takes a plate or says "Siji!"', () => {
    const state = example({ tea: [0, 7, 7] });
    expect(apply(state, 0, refuse('koral-9-a'))).toEqual(illegalAction);
    expect(ok(apply(state, 0, take('koral-9-a'))).turn).toBe(1);
    expect(ok(apply(state, 0, force)).turn).toBe(1);
  });

  test('a card that is not on a plate, another turn and an old tap are rejected', () => {
    expect(apply(example(), 0, take('plum-10-a'))).toEqual(illegalCard);
    expect(apply(example(), 0, refuse('plum-10-a'))).toEqual(illegalCard);
    expect(apply(example(), 1, take('laut-6-a'))).toEqual({ ok: false, code: 'not_your_turn' });
    expect(apply(example(), 0, { ...refuse('laut-6-a'), rev: 0 } as Action)).toEqual({
      ok: false,
      code: 'stale_rev',
    });
  });

  test('the actions of the other games are rejected, and theirs reject these', () => {
    const others: Action[] = [
      { type: 'draw' },
      { type: 'endTurn' },
      { type: 'play', cardId: 'laut-6-a' },
      { type: 'match', targetId: 'laut-6-a', cardIds: ['laut-4-a'] },
      { type: 'catch' },
    ];
    for (const action of others) expect(apply(example(), 0, action)).toEqual(illegalAction);
    for (const game of ['siji', 'ngitung'] as const) {
      const state = table({
        hands: [['laut-1-a'], ['laut-2-a']],
        top: 'laut-7-a',
        rules: { game },
      });
      for (const action of [take('laut-7-a'), refuse('laut-7-a'), force]) {
        expect(apply(state, 0, action)).toEqual(illegalAction);
      }
    }
  });
});

describe('"Siji!"', () => {
  const state = () =>
    dishes({
      plates: [
        ['laut-6-a', 0],
        ['koral-9-a', 0],
      ],
      taken: [[], [], []],
      drawPile: pile,
    });

  test('the next player has to take a plate', () => {
    const result = apply(state(), 0, force);
    const forced = ok(result);
    expect(forced).toMatchObject({ turn: 1, forced: true, shouted: [true, false, false] });
    expect(result.ok && result.events).toEqual([{ type: 'forced', seat: 1, from: 0 }]);
    expect(apply(forced, 1, refuse('laut-6-a'))).toEqual(illegalAction);
    const taken = ok(apply(forced, 1, take('laut-6-a')));
    expect(taken).toMatchObject({ turn: 2, forced: false });
    expect(ok(apply(taken, 2, refuse('koral-9-a'))).turn).toBe(0);
  });

  test('answering it with their own passes it on, until nobody has one left', () => {
    const last = play(state(), [
      [0, force],
      [1, force],
      [2, force],
    ]);
    expect(last).toMatchObject({ turn: 0, forced: true, shouted: [true, true, true] });
    expect(apply(last, 0, force)).toEqual(illegalAction);
    expect(apply(last, 0, refuse('laut-6-a'))).toEqual(illegalAction);
    expect(ok(apply(last, 0, take('laut-6-a')))).toMatchObject({ turn: 1, forced: false });
  });

  test('works once a round', () => {
    const later = play(state(), [
      [0, force],
      [1, take('laut-6-a')],
      [2, refuse('koral-9-a')],
    ]);
    expect(apply(later, 0, force)).toEqual(illegalAction);
  });
});

describe('the end of a round', () => {
  test('ends when one plate is left, and nobody eats that one', () => {
    const state = dishes({
      plates: [
        ['laut-6-a', 1],
        ['koral-9-a', 3],
      ],
      taken: [['laut-5-a'], ['plum-3-a'], ['kunyit-8-a']],
      tea: [1, 0, 2],
    });
    const result = apply(state, 0, take('laut-6-a'));
    const over = ok(result);
    // 5 - 2, 3 - 0 and 8 - 2: seat 1 holds fewer cards than seat 0.
    expect(over).toMatchObject({ phase: 'matchOver', winner: 1 });
    expect(plateIds(over)).toEqual([['koral-9-a', 3]]);
    expect(result.ok && result.events.at(-2)).toEqual({ type: 'roundOver', winner: 1, points: 3 });
  });

  const finish = (taken: string[][], tea: number[]) =>
    ok(
      apply(
        dishes({
          plates: [
            ['kunyit-10-a', 0],
            ['koral-9-a', 0],
          ],
          taken,
          tea,
        }),
        0,
        take('kunyit-10-a'),
      ),
    ).winner;

  test('a tie goes to the fewest cards, then the most tea, then who plays next', () => {
    expect(finish([[], ['laut-1-a', 'plum-1-a'], ['laut-2-a']], [0, 0, 0])).toBe(2);
    expect(finish([[], ['laut-1-a'], ['laut-2-a']], [0, 1, 2])).toBe(2);
    expect(finish([[], ['laut-2-a'], ['plum-2-a']], [0, 1, 1])).toBe(1);
  });

  test('the ranking counts how full everyone is, with the same ties', () => {
    const over = dishes({
      plates: [],
      taken: [['laut-9-a'], ['laut-2-a'], ['koral-1-a', 'plum-1-a'], ['kunyit-9-a'], []],
      tea: [0, 0, 0, 0, 0],
    });
    const ranks = rankingOf({ ...over, winner: 1, out: [false, false, false, false, true] });
    expect(ranks.map(({ seat, place, pointsLeft }) => [seat, place, pointsLeft])).toEqual([
      [1, 1, 2],
      [2, 2, 2],
      [0, 3, 9],
      [3, 3, 9],
      [4, 5, 0],
    ]);
  });

  test('when the match time runs out the least full wins after this turn', () => {
    const state = dishes({
      rules: { duration: 5 },
      plates: [
        ['laut-6-a', 0],
        ['koral-9-a', 0],
      ],
      taken: [['laut-9-a'], ['plum-3-a']],
      drawPile: pile,
    });
    const late = ok(apply(state, 0, { type: 'timeUp' }));
    expect(late.phase).toBe('turn');
    expect(ok(apply(late, 0, refuse('koral-9-a')))).toMatchObject({
      phase: 'matchOver',
      winner: 1,
    });
  });
});

describe('time runs out or a player leaves', () => {
  const state = (rest: Partial<Setup> = {}) =>
    dishes({
      plates: [
        ['laut-6-a', 2],
        ['koral-3-a', 1],
      ],
      taken: [['laut-5-a'], ['plum-3-a'], []],
      drawPile: pile,
      ...rest,
    });
  const timeout: Action = { type: 'timeout' };

  test('refuses on the plate with the least tea', () => {
    const after = ok(apply(state(), 0, timeout));
    expect(after).toMatchObject({ tea: [6, 7, 7], turn: 1, timeouts: [1, 0, 0] });
    expect(after.plates.map(({ tea }) => tea)).toEqual([2, 2]);
  });

  test('takes the plate that fills them the least when refusing is not allowed', () => {
    for (const rest of [{ forced: true }, { tea: [0, 7, 7] }]) {
      const after = ok(apply(state(rest), 0, timeout));
      expect(ids(after.taken[0])).toEqual(['laut-5-a', 'laut-6-a']);
      expect(after).toMatchObject({ turn: 1, forced: false });
    }
  });

  test('a player who leaves takes their cards and tea along, and "Siji!" goes to the next', () => {
    const left = ok(apply(state({ forced: true }), 0, { type: 'forfeit' }));
    expect(left).toMatchObject({ turn: 1, forced: true, tea: [0, 7, 7], phase: 'turn' });
    expect(left.taken[0]).toEqual([]);
    expect(ids(left.aside)).toEqual(['laut-5-a']);
    expect(ids(left.drawPile).sort()).toEqual([...pile].sort());
  });

  test('the last player left wins the match', () => {
    const two = ok(apply(state(), 1, { type: 'forfeit' }));
    expect(ok(apply(two, 2, { type: 'forfeit' }))).toMatchObject({ phase: 'matchOver', winner: 0 });
  });
});

describe('what the players see', () => {
  test('plates, cards taken and tea are open; the cards aside are not', () => {
    const state = { ...dishes({ plates: [['laut-6-a', 2]], taken: [['laut-5-a'], []] }) };
    state.aside = [card('plum-1-a')];
    for (const view of [viewFor(state, 1), spectatorView(state)]) {
      expect(view).toMatchObject({
        plates: state.plates,
        taken: state.taken,
        tea: [7, 7],
        shouted: [false, false],
        forced: false,
      });
      expect(JSON.stringify(view)).not.toContain('plum-1-a');
    }
  });

  test('a room from before this game goes on as Siji', () => {
    const fields = ['plates', 'taken', 'tea', 'shouted', 'forced', 'aside'];
    const old = JSON.parse(
      JSON.stringify(
        table({ hands: [['laut-1-a', 'plum-1-a'], ['laut-2-a']], top: 'laut-7-a' }),
        (key, value: unknown) => (fields.includes(key) ? undefined : value),
      ),
    ) as GameState;
    expect(viewFor(old, 0)).toMatchObject({ plates: [], taken: [[], []], tea: [0, 0] });
    expect(ok(apply(old, 0, { type: 'play', cardId: 'laut-1-a' })).turn).toBe(1);
  });
});
