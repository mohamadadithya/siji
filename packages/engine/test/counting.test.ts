import { describe, expect, test } from 'vitest';
import {
  apply,
  buildCountingDeck,
  cardPoints,
  createGame,
  defaultRules,
  fits,
  matchesFor,
  playableCardIds,
  sameColor,
  shelfLimit,
  spectatorView,
  viewFor,
} from '../src/index';
import type { Action, Card, GameState, Rules, Seat } from '../src/index';
import { card, ids, ok, play, table } from './helpers';

const illegalAction = { ok: false, code: 'illegal_action' };
const illegalCard = { ok: false, code: 'illegal_card' };

type Setup = {
  shelf: string[];
  hands: string[][];
  drawPile?: string[];
  discard?: string[];
  rules?: Partial<Rules>;
};
function counting({ shelf, hands, drawPile = [], discard = [], rules = {} }: Setup): GameState {
  return {
    ...table({ hands, drawPile, top: 'koral-1-a', rules: { game: 'ngitung', ...rules } }),
    discard: discard.map(card),
    shelf: shelf.map((id) => ({ card: card(id), matched: [] })),
  };
}
const match = (targetId: string, ...cardIds: string[]): Action => ({
  type: 'match',
  targetId,
  cardIds,
});
const place = (cardId: string): Action => ({ type: 'place', cardId });
const draw: Action = { type: 'draw' };
const endTurn: Action = { type: 'endTurn' };
const shelfIds = (state: GameState) => state.shelf.map((spot) => spot.card.id);
const pile = ['plum-10-a', 'plum-9-a', 'plum-8-a', 'plum-7-a', 'plum-6-a'];

describe('the deck', () => {
  const deck = buildCountingDeck();
  const count = (is: (card: Card) => boolean) => deck.filter(is).length;

  test('108 different cards: numbers 1 and 3 to 10, Bebas and Loro', () => {
    expect(new Set(deck.map(({ id }) => id)).size).toBe(108);
    const values = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((value) =>
      count(
        ({ color, face }) => color === 'laut' && face.kind === 'number' && face.value === value,
      ),
    );
    expect(values).toEqual([3, 0, 3, 3, 3, 2, 2, 2, 2, 2]);
    expect(count(({ color, face }) => color === 'laut' && face.kind === 'any')).toBe(2);
    expect(count(({ color, face }) => color === null && face.kind === 'two')).toBe(12);
  });

  test('points: the number, 20 for Loro, 40 for Bebas', () => {
    expect(['koral-10-a', 'two-a', 'koral-any-a'].map((id) => cardPoints(card(id)))).toEqual([
      10, 20, 40,
    ]);
  });
});

describe('which cards match', () => {
  const values = ({ face }: Card) => {
    if (face.kind === 'number') return [face.value];
    return face.kind === 'two' ? [2] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  };
  // One card of every face; the color plays no part.
  const faces = [...new Map(buildCountingDeck().map((c) => [JSON.stringify(c.face), c])).values()];

  test('the same as trying every value of every card', () => {
    for (const target of faces) {
      for (const one of faces) {
        const single = values(one).some((value) => values(target).includes(value));
        expect(fits(target, [one])).toBe(single);
        for (const other of faces) {
          const pair = values(one).some((a) =>
            values(other).some((b) => values(target).includes(a + b)),
          );
          expect(fits(target, [one, other])).toBe(pair);
        }
      }
    }
  });

  test('one color: Loro takes the color of the others', () => {
    const same = (...list: string[]) => sameColor(list.map(card));
    expect(same('koral-7-a', 'koral-4-a', 'koral-3-a')).toBe(true);
    expect(same('koral-7-a', 'koral-5-a', 'two-a')).toBe(true);
    expect(same('koral-7-a', 'koral-4-a', 'laut-3-a')).toBe(false);
    expect(same('two-a', 'koral-1-a', 'laut-1-a')).toBe(false);
    expect(same('two-a', 'two-b')).toBe(true);
  });

  test('every match for the shelf, except on a card already matched', () => {
    const shelf = [
      { card: card('koral-7-a'), matched: [] },
      { card: card('laut-4-a'), matched: [card('plum-4-a')] },
    ];
    const hand = ['koral-4-a', 'laut-3-a', 'plum-7-a'].map(card);
    expect(matchesFor(shelf, hand)).toEqual([
      { targetId: 'koral-7-a', cardIds: ['koral-4-a', 'laut-3-a'] },
      { targetId: 'koral-7-a', cardIds: ['plum-7-a'] },
    ]);
  });
});

test('a round starts with two open cards and an empty discard pile', () => {
  const game = createGame({ ...defaultRules, game: 'ngitung' }, [1, 2, 3, 4], 3);
  const state = ok(apply(game, 0, { type: 'nextRound' }));
  expect(state.shelf).toHaveLength(2);
  expect(state.discard).toEqual([]);
  expect(state.hands.map((hand) => hand.length)).toEqual([7, 7, 7]);
  expect(state.drawPile).toHaveLength(108 - 21 - 2);
});

test('changing the game between matches changes the deck', () => {
  const game = createGame(defaultRules, [1, 2, 3, 4]);
  const kinds = (state: GameState) =>
    new Set(
      [...state.hands.flat(), ...state.drawPile, ...state.shelf.map((spot) => spot.card)].map(
        ({ face }) => face.kind,
      ),
    );
  const start = (state: GameState, rules: Rules) =>
    play(state, [
      [0, { type: 'setRules', rules }],
      [0, { type: 'start', seats: [0, 1] }],
    ]);
  const counted = start(game, { ...defaultRules, game: 'ngitung' });
  expect(kinds(counted)).toEqual(new Set(['number', 'two', 'any']));
  const siji = start(ok(apply(counted, 0, { type: 'forfeit' })), defaultRules);
  expect(kinds(siji).has('two')).toBe(false);
  expect(siji.shelf).toEqual([]);
});

describe('a turn', () => {
  // The example in docs/rencana-fitur.md.
  const example = () =>
    counting({
      shelf: ['koral-7-a', 'laut-5-a'],
      hands: [
        ['koral-4-a', 'koral-3-a', 'plum-5-a', 'kunyit-9-a', 'kunyit-8-a'],
        ['laut-1-a', 'laut-3-a'],
        ['laut-4-a', 'laut-6-a'],
      ],
      drawPile: pile,
    });

  test('a pair in one color, a single without, then the shelf fills up and a card goes on it', () => {
    const pair = ok(apply(example(), 0, match('koral-7-a', 'koral-4-a', 'koral-3-a')));
    expect(pair.owed).toBe(1);
    expect(ids(pair.hands[1])).toEqual(['laut-1-a', 'laut-3-a', 'plum-10-a']);
    expect(pair.hands[2]).toHaveLength(2);
    expect(ids(pair.shelf[0]?.matched)).toEqual(['koral-4-a', 'koral-3-a']);

    const ended = play(pair, [
      [0, match('laut-5-a', 'plum-5-a')],
      [0, endTurn],
    ]);
    expect(ended).toMatchObject({ phase: 'place', turn: 0, owed: 1 });
    expect(shelfIds(ended)).toEqual(['plum-9-a', 'plum-8-a']);
    expect(ended.discard).toHaveLength(5);

    const placed = ok(apply(ended, 0, place('kunyit-9-a')));
    expect(placed).toMatchObject({ phase: 'turn', turn: 1, owed: 0, catchable: 0 });
    expect(shelfIds(placed)).toEqual(['plum-9-a', 'plum-8-a', 'kunyit-9-a']);
    expect(ids(placed.hands[0])).toEqual(['kunyit-8-a']);
  });

  test('a single in one color puts a card on the shelf, and nobody draws', () => {
    const state = counting({
      shelf: ['koral-7-a', 'laut-5-a'],
      hands: [['koral-7-b', 'plum-1-a', 'plum-3-a'], ['laut-1-a']],
      drawPile: pile,
    });
    const matched = ok(apply(state, 0, match('koral-7-a', 'koral-7-b')));
    expect(matched.owed).toBe(1);
    expect(matched.hands[1]).toHaveLength(1);
  });

  test('without a match in one color the turn passes at once, and cards left on the shelf stay', () => {
    const state = play(example(), [
      [0, match('laut-5-a', 'plum-5-a')],
      [0, endTurn],
    ]);
    expect(state).toMatchObject({ phase: 'turn', turn: 1 });
    expect(shelfIds(state)).toEqual(['koral-7-a', 'plum-10-a']);
  });

  test('draw one, then put a card on the shelf', () => {
    const state = play(example(), [
      [0, draw],
      [0, endTurn],
    ]);
    expect(state).toMatchObject({ phase: 'place', owed: 1 });
    expect(state.hands[0]).toHaveLength(6);
    const placed = ok(apply(state, 0, place('plum-10-a')));
    expect(placed).toMatchObject({ turn: 1, drew: false });
    expect(shelfIds(placed)).toEqual(['koral-7-a', 'laut-5-a', 'plum-10-a']);
  });

  test('a match after drawing takes the place of that card', () => {
    const state = play(example(), [
      [0, draw],
      [0, match('laut-5-a', 'plum-5-a')],
      [0, endTurn],
    ]);
    expect(state).toMatchObject({ phase: 'turn', turn: 1, drew: false });
  });

  test('what the rules turn down', () => {
    const state = example();
    const after = (...steps: Action[]) =>
      play(
        state,
        steps.map((step) => [0, step]),
      );
    const matched = after(match('laut-5-a', 'plum-5-a'));
    expect(apply(state, 0, endTurn)).toEqual(illegalAction);
    expect(apply(after(draw), 0, draw)).toEqual(illegalAction);
    expect(apply(matched, 0, draw)).toEqual(illegalAction);
    expect(apply(state, 0, place('plum-5-a'))).toEqual(illegalAction);
    expect(apply(after(draw, endTurn), 0, match('laut-5-a', 'plum-5-a'))).toEqual(illegalAction);
    // Too many cards, the same card twice, someone else's, the wrong sum, or an unknown target.
    const five = (...cards: string[]) => apply(state, 0, match('laut-5-a', ...cards));
    expect(five()).toEqual(illegalCard);
    expect(five('koral-4-a', 'koral-3-a', 'plum-5-a')).toEqual(illegalCard);
    expect(five('plum-5-a', 'plum-5-a')).toEqual(illegalCard);
    expect(five('laut-1-a', 'koral-4-a')).toEqual(illegalCard);
    expect(five('koral-4-a')).toEqual(illegalCard);
    expect(apply(state, 0, match('laut-9-a', 'kunyit-9-a'))).toEqual(illegalCard);
    expect(apply(after(draw, endTurn), 0, place('laut-1-a'))).toEqual(illegalCard);
    expect(apply(state, 1, draw)).toEqual({ ok: false, code: 'not_your_turn' });
    expect(apply(state, 0, { ...draw, rev: 0 })).toEqual({ ok: false, code: 'stale_rev' });
  });

  test('a card on the shelf is matched once', () => {
    const state = counting({
      shelf: ['koral-7-a', 'laut-5-a'],
      hands: [['laut-7-a', 'plum-7-a', 'plum-1-a'], ['laut-1-a']],
    });
    const matched = ok(apply(state, 0, match('koral-7-a', 'laut-7-a')));
    expect(apply(matched, 0, match('koral-7-a', 'plum-7-a'))).toEqual(illegalCard);
  });

  test('neither game takes the moves of the other', () => {
    expect(apply(example(), 0, { type: 'play', cardId: 'plum-5-a' })).toEqual(illegalAction);
    const siji = table({ hands: [['laut-1-a'], ['laut-2-a']], top: 'laut-7-a' });
    for (const action of [match('laut-7-a', 'laut-1-a'), place('laut-1-a'), endTurn]) {
      expect(apply(siji, 0, action)).toEqual(illegalAction);
    }
  });

  test('a full shelf sends the card under the discard pile', () => {
    const shelf = ['laut-9-a', 'laut-9-b', 'laut-10-a', 'laut-10-b', 'laut-8-a', 'laut-8-b'];
    expect(shelf).toHaveLength(shelfLimit);
    const state = play(
      counting({
        shelf,
        hands: [['plum-1-a', 'plum-3-a'], ['laut-1-a']],
        drawPile: pile,
        discard: ['koral-1-a'],
      }),
      [
        [0, draw],
        [0, endTurn],
        [0, place('plum-1-a')],
      ],
    );
    expect(shelfIds(state)).toEqual(shelf);
    expect(ids(state.discard)).toEqual(['plum-1-a', 'koral-1-a']);
  });

  test('with no card left to draw, a card still goes on the shelf, so a round cannot stall', () => {
    const state = counting({
      shelf: ['laut-9-a', 'laut-8-a'],
      hands: [['plum-1-a'], ['laut-1-a']],
    });
    const over = play(state, [
      [0, draw],
      [0, endTurn],
      [0, place('plum-1-a')],
    ]);
    expect(over).toMatchObject({ phase: 'matchOver', winner: 0 });
  });
});

describe('"Siji!"', () => {
  const oneLeft = () =>
    counting({
      shelf: ['koral-7-a', 'laut-5-a'],
      hands: [
        ['plum-7-a', 'plum-1-a'],
        ['laut-1-a', 'laut-3-a'],
      ],
      drawPile: pile,
    });

  test('a player with one card can be caught only after the turn', () => {
    const matched = ok(apply(oneLeft(), 0, match('koral-7-a', 'plum-7-a')));
    expect(apply(matched, 1, { type: 'catch' })).toEqual(illegalAction);
    const ended = ok(apply(matched, 0, endTurn));
    expect(ended.catchable).toBe(0);
    expect(ok(apply(ended, 1, { type: 'catch' })).hands[0]).toHaveLength(3);
  });

  test('calling it during the turn is in time', () => {
    const state = play(oneLeft(), [
      [0, match('koral-7-a', 'plum-7-a')],
      [0, { type: 'call' }],
      [0, endTurn],
    ]);
    expect(state.catchable).toBeNull();
    expect(state.called[0]).toBe(true);
  });
});

describe('the end of a round', () => {
  test('a last pair in one color: the next player draws first, and that card counts', () => {
    const state = counting({
      shelf: ['koral-7-a', 'laut-5-a'],
      hands: [['koral-4-a', 'koral-3-a'], ['laut-1-a']],
      drawPile: pile,
      rules: { match: 'points', pointsTarget: 200 },
    });
    const over = ok(apply(state, 0, match('koral-7-a', 'koral-4-a', 'koral-3-a')));
    expect(over).toMatchObject({ phase: 'roundOver', winner: 0, scores: [11, 0], owed: 0 });
    const next = ok(apply(over, 0, { type: 'nextRound' }));
    // Every card of this small table came back: seven for each player would need more.
    expect([...next.hands.flat(), ...next.drawPile, ...next.shelf]).toHaveLength(10);
  });

  test('the last card may go on the shelf as a bonus', () => {
    const state = counting({
      shelf: ['koral-7-a', 'laut-5-a'],
      hands: [['koral-7-b', 'plum-1-a'], ['laut-1-a']],
      drawPile: pile,
    });
    const over = play(state, [
      [0, match('koral-7-a', 'koral-7-b')],
      [0, endTurn],
      [0, place('plum-1-a')],
    ]);
    expect(over).toMatchObject({ phase: 'matchOver', winner: 0 });
  });
});

describe('time and leaving', () => {
  const state = () =>
    counting({
      shelf: ['koral-7-a', 'laut-5-a'],
      hands: [
        ['koral-7-b', 'plum-1-a', 'plum-3-a'],
        ['laut-1-a', 'laut-3-a'],
        ['laut-4-a', 'laut-6-a'],
      ],
      drawPile: pile,
    });
  const timeout: Action = { type: 'timeout' };

  test('out of time without a move: one card, and the turn passes', () => {
    const after = ok(apply(state(), 0, timeout));
    expect(after).toMatchObject({ phase: 'turn', turn: 1, owed: 0 });
    expect(after.hands[0]).toHaveLength(4);
    expect(after.timeouts[0]).toBe(1);
  });

  test('out of time after drawing or matching: no more cards, and the bonus lapses', () => {
    const drawn = play(state(), [
      [0, draw],
      [0, timeout],
    ]);
    expect(drawn).toMatchObject({ phase: 'turn', turn: 1, drew: false });
    expect(drawn.hands[0]).toHaveLength(4);
    const matched = play(state(), [
      [0, match('koral-7-a', 'koral-7-b')],
      [0, timeout],
    ]);
    expect(matched).toMatchObject({ phase: 'turn', turn: 1, owed: 0 });
    expect(shelfIds(matched)).toEqual(['laut-5-a', 'plum-10-a']);
  });

  test('out of time with a card to put down: it stays in hand', () => {
    const after = play(state(), [
      [0, draw],
      [0, endTurn],
      [0, timeout],
    ]);
    expect(after).toMatchObject({ phase: 'turn', turn: 1, owed: 0 });
    expect(after.hands[0]).toHaveLength(4);
  });

  test('leaving during a turn tidies the shelf for the next player, also during a pause', () => {
    const matched = ok(apply(state(), 0, match('koral-7-a', 'koral-7-b')));
    const left = ok(apply(matched, 0, { type: 'forfeit' }));
    expect(left).toMatchObject({ phase: 'turn', turn: 1, owed: 0 });
    expect(left.shelf).toHaveLength(2);
    expect(left.shelf.every((spot) => spot.matched.length === 0)).toBe(true);

    const placing = play(state(), [
      [0, draw],
      [0, endTurn],
      [0, { type: 'pause' }],
      [0, { type: 'forfeit' }],
      [1, { type: 'resume' }],
    ]);
    expect(placing).toMatchObject({ phase: 'turn', turn: 1, owed: 0, drew: false });
  });

  test('when the match time runs out, the turn is played to its end first', () => {
    const late = play({ ...state(), rules: { ...state().rules, duration: 5 } }, [
      [0, { type: 'timeUp' }],
      [0, draw],
      [0, endTurn],
    ]);
    expect(late.phase).toBe('place');
    // 4 points for the second player, 11 and 10 for the others.
    expect(ok(apply(late, 0, place('plum-10-a')))).toMatchObject({ phase: 'matchOver', winner: 1 });
  });
});

describe('what the players see', () => {
  test('the shelf, what is still owed, and whether a card was drawn', () => {
    const state = counting({
      shelf: ['koral-7-a', 'laut-5-a'],
      hands: [['koral-7-b', 'plum-1-a', 'plum-9-b'], ['laut-1-a']],
      drawPile: pile,
    });
    expect(playableCardIds(viewFor(state, 0))).toEqual(['koral-7-b']);
    expect(playableCardIds(viewFor(state, 1))).toEqual([]);
    const placing = play(state, [
      [0, draw],
      [0, endTurn],
    ]);
    for (const view of [viewFor(placing, 1 as Seat), spectatorView(placing)]) {
      expect(view).toMatchObject({ shelf: placing.shelf, owed: 1, drew: true });
    }
    expect(playableCardIds(viewFor(placing, 0))).toHaveLength(4);
  });

  test('a room from before this game goes on as Siji', () => {
    const old = JSON.parse(
      JSON.stringify(
        table({ hands: [['laut-1-a', 'plum-1-a'], ['laut-2-a']], top: 'laut-7-a' }),
        (key, value: unknown) =>
          ['shelf', 'owed', 'drew', 'game'].includes(key) ? undefined : value,
      ),
    ) as GameState;
    expect(viewFor(old, 0)).toMatchObject({ shelf: [], owed: 0, drew: false });
    expect(ok(apply(old, 0, { type: 'play', cardId: 'laut-1-a' })).turn).toBe(1);
  });
});
