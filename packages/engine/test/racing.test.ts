import { describe, expect, test } from 'vitest';
import {
  apply,
  createGame,
  defaultRules,
  raceMoves,
  rankingOf,
  spectatorView,
  viewFor,
} from '../src/index';
import type { Action, GameEvent, GameState, Rules, Seat } from '../src/index';
import { ok, play, table } from './helpers';

const illegalAction = { ok: false, code: 'illegal_action' };

type Setup = {
  // Steps of every pawn per seat: -1 in the cart, 24 home. A * marks a covered pawn.
  pawns: (number | `${number}*`)[][];
  dice?: number[];
  shouts?: boolean[];
  turn?: Seat;
  out?: boolean[];
  rules?: Partial<Rules>;
};
// The first seat's cart is on cell 0, the others follow around the ring of 24 cells.
function race({ pawns, dice = [], shouts, turn = 0, out, rules = {} }: Setup): GameState {
  const seats = pawns.map((_, seat) => seat as Seat);
  return {
    ...table({
      hands: pawns.map(() => []),
      top: 'koral-1-a',
      turn,
      ...(out && { out }),
      rules: { game: 'sijido', ...rules },
    }),
    discard: [],
    race: {
      seats,
      pawns: pawns.map((row) =>
        row.map((pawn) => ({ steps: parseInt(`${pawn}`), covered: `${pawn}`.endsWith('*') })),
      ),
      dice,
      shouts: shouts ?? pawns.map(() => true),
    },
  };
}
const roll: Action = { type: 'roll' };
const move = (pawn: number, die: number): Action => ({ type: 'move', pawn, die });
const makeOne = (die: number): Action => ({ type: 'makeOne', die });
const stepsOf = (state: GameState, seat: Seat) =>
  state.race?.pawns[seat]?.map(({ steps, covered }) => (covered ? `${steps}*` : steps));
function eventsOf(state: GameState, seat: Seat, action: Action): GameEvent[] {
  const result = apply(state, seat, action);
  if (!result.ok) expect.fail(result.code);
  return result.events;
}
const atStart = [0, -1, -1, -1];

describe('the start of a round', () => {
  const start = (players: number) =>
    apply(createGame({ ...defaultRules, game: 'sijido' }, [1, 2, 3, 4], players), 0, {
      type: 'nextRound',
    });

  test.each([
    [2, [0, 4]],
    [3, [0, 3, 5]],
    [4, [0, 1, 3, 7]],
  ])('%i players: one pawn out, further ahead for whoever goes later', (players, ahead) => {
    const state = ok(start(players));
    const order = state.race?.seats ?? [];
    expect(order[0]).toBe(state.turn);
    expect(order.map((seat) => stepsOf(state, seat))).toEqual(
      ahead.map((steps) => [steps, -1, -1, -1]),
    );
    expect(state.race).toMatchObject({ dice: [], shouts: Array(players).fill(true) });
    expect(state).toMatchObject({ phase: 'turn', drawPile: [], discard: [] });
  });

  test('five players do not fit on the board', () => {
    expect(start(5)).toMatchObject(illegalAction);
  });

  test('a big room starts with the seats that are taken', () => {
    const state = ok(
      apply(createGame({ ...defaultRules, game: 'sijido' }, [1, 2, 3, 4], 6), 0, {
        type: 'start',
        seats: [1, 4],
      }),
    );
    expect([...(state.race?.seats ?? [])].sort()).toEqual([1, 4]);
    expect(stepsOf(state, 0)).toEqual([]);
  });

  test('a card game after it has its whole deck again', () => {
    const over: GameState = {
      ...race({ pawns: [[24, 24, 24, 24], atStart] }),
      phase: 'matchOver',
    };
    const next = play(over, [
      [0, { type: 'setRules', rules: defaultRules }],
      [0, { type: 'nextRound' }],
    ]);
    expect(next.race).toBeNull();
    expect([...next.hands.flat(), ...next.drawPile, ...next.discard]).toHaveLength(108);
  });
});

describe('a turn', () => {
  test('starts with a roll of two dice, once', () => {
    const state = race({ pawns: [atStart, atStart] });
    expect(apply(state, 0, move(0, 3))).toMatchObject(illegalAction);
    const rolled = ok(apply(state, 0, roll));
    const dice = rolled.race?.dice ?? [];
    expect(dice).toHaveLength(2);
    expect(dice.every((die) => die >= 1 && die <= 6)).toBe(true);
    expect(eventsOf(state, 0, roll)).toEqual([{ type: 'rolled', seat: 0, dice }]);
    expect(rolled.turn).toBe(0);
    expect(apply(rolled, 0, roll)).toMatchObject(illegalAction);
  });

  test('uses both dice, on two pawns or twice on one, in any order', () => {
    const state = race({ pawns: [[2, 5, -1, -1], atStart], dice: [3, 6] });
    const once = ok(apply(state, 0, move(1, 6)));
    expect(once).toMatchObject({ turn: 0, race: { dice: [3] } });
    expect(stepsOf(once, 0)).toEqual([2, 11, -1, -1]);
    expect(apply(once, 0, move(0, 6))).toMatchObject(illegalAction);
    const twice = ok(apply(once, 0, move(1, 3)));
    expect(stepsOf(twice, 0)).toEqual([2, 14, -1, -1]);
    expect(twice).toMatchObject({ turn: 1, race: { dice: [] } });
  });

  test('a double is two dice of the same number', () => {
    const state = race({ pawns: [atStart, atStart], dice: [4, 4] });
    expect(ok(apply(state, 0, move(0, 4))).race?.dice).toEqual([4]);
  });

  test('any number takes a pawn out of the cart, onto the cart cell', () => {
    const state = race({ pawns: [atStart, atStart], dice: [5, 2] });
    expect(eventsOf(state, 0, move(3, 5))).toEqual([
      { type: 'moved', seat: 0, pawn: 3, from: -1, to: 0 },
    ]);
  });

  test('steps past home do not matter, and a pawn at home stays there', () => {
    const state = race({ pawns: [[22, 24, 3, 3], atStart], dice: [6, 1] });
    expect(stepsOf(ok(apply(state, 0, move(0, 6))), 0)).toEqual([24, 24, 3, 3]);
    expect(apply(state, 0, move(1, 6))).toMatchObject(illegalAction);
    expect(apply(state, 0, move(4, 6))).toMatchObject(illegalAction);
  });

  test('only the player on turn moves, and card moves are not part of this game', () => {
    const state = race({ pawns: [atStart, atStart], dice: [1, 2] });
    expect(apply(state, 1, move(0, 1))).toMatchObject({ code: 'not_your_turn' });
    expect(apply(state, 0, { type: 'draw' })).toMatchObject(illegalAction);
    const cards = table({ hands: [['laut-1-a'], ['laut-2-a']], top: 'laut-7-a' });
    for (const action of [roll, move(0, 1), makeOne(2)]) {
      expect(apply(cards, 0, action)).toMatchObject(illegalAction);
    }
  });

  test('a second tap with the old rev is refused', () => {
    const state = race({ pawns: [atStart, atStart], dice: [2, 2] });
    const tap: Action = { type: 'move', pawn: 0, die: 2, rev: state.rev };
    expect(apply(ok(apply(state, 0, tap)), 0, tap)).toMatchObject({ code: 'stale_rev' });
  });
});

describe('kicking', () => {
  // With two players, seat 1's cart is on cell 12: 2 steps there is cell 14.
  test('sends every pawn on the cell back to its cart, covered, and gives "Siji!" back', () => {
    const state = race({
      pawns: [
        [10, -1, -1, -1],
        [2, 2, 5, -1],
      ],
      dice: [4, 1],
      shouts: [true, false],
    });
    const after = ok(apply(state, 0, move(0, 4)));
    expect(stepsOf(after, 0)).toEqual([14, -1, -1, -1]);
    expect(stepsOf(after, 1)).toEqual(['-1*', '-1*', 5, -1]);
    expect(after.race?.shouts).toEqual([true, true]);
    expect(eventsOf(state, 0, move(0, 4))).toEqual([
      { type: 'moved', seat: 0, pawn: 0, from: 10, to: 14 },
      { type: 'kicked', seat: 1, pawn: 0, from: 0 },
      { type: 'kicked', seat: 1, pawn: 1, from: 0 },
    ]);
  });

  test('a covered pawn stays where it is, for the rest of the round', () => {
    const state = race({
      pawns: [
        [10, -1, -1, -1],
        ['2*', 2, -1, -1],
      ],
      dice: [4, 1],
    });
    expect(stepsOf(ok(apply(state, 0, move(0, 4))), 1)).toEqual(['2*', '-1*', -1, -1]);
    const out = race({ pawns: [atStart, ['-1*', 0, 0, 0]], dice: [4, 1], turn: 1 });
    expect(stepsOf(ok(apply(out, 1, move(0, 4))), 1)).toEqual(['0*', 0, 0, 0]);
  });

  test('nobody is kicked on a cart cell, on the way past, or by their own pawns', () => {
    const carts = race({
      pawns: [
        [8, -1, -1, -1],
        [0, 12, -1, -1],
      ],
      dice: [4, 1],
    });
    expect(stepsOf(ok(apply(carts, 0, move(0, 4))), 1)).toEqual([0, 12, -1, -1]);
    expect(stepsOf(ok(apply(carts, 0, move(1, 1))), 1)).toEqual([0, 12, -1, -1]);
    const past = race({
      pawns: [
        [10, 14, -1, -1],
        [1, -1, -1, -1],
      ],
      dice: [4, 1],
    });
    const after = ok(apply(past, 0, move(0, 4)));
    expect(stepsOf(after, 0)).toEqual([14, 14, -1, -1]);
    expect(stepsOf(after, 1)).toEqual([1, -1, -1, -1]);
  });

  test('a pawn that gets home kicks nobody', () => {
    const state = race({
      pawns: [
        [20, -1, -1, -1],
        [13, -1, -1, -1], // cell 1
      ],
      dice: [5, 1],
    });
    expect(stepsOf(ok(apply(state, 0, move(0, 5))), 1)).toEqual([13, -1, -1, -1]);
  });

  test('raceMoves: every pawn and die that fits, with who would be kicked', () => {
    const state = race({
      pawns: [
        [10, 24, 24, -1],
        [2, -1, -1, -1],
      ],
      dice: [4, 1],
    });
    expect(state.race && raceMoves(state.race, 0)).toEqual([
      { pawn: 0, die: 4, to: 14, kicks: [{ seat: 1, pawn: 0 }] },
      { pawn: 0, die: 1, to: 11, kicks: [] },
      { pawn: 3, die: 4, to: 0, kicks: [] },
      { pawn: 3, die: 1, to: 0, kicks: [] },
    ]);
  });
});

describe('"Siji!"', () => {
  test('turns one die into a 1, once, before the first pawn moves', () => {
    const state = race({ pawns: [atStart, atStart], dice: [5, 3] });
    const after = ok(apply(state, 0, makeOne(5)));
    expect(after).toMatchObject({ turn: 0, race: { dice: [1, 3], shouts: [false, true] } });
    expect(eventsOf(state, 0, makeOne(5))).toEqual([{ type: 'madeOne', seat: 0, die: 5 }]);
    expect(apply(after, 0, makeOne(3))).toMatchObject(illegalAction);
    const moved = ok(apply(state, 0, move(0, 5)));
    expect(apply(moved, 0, makeOne(3))).toMatchObject(illegalAction);
  });

  test('not before the roll, on a die that is not there, or on a 1', () => {
    expect(apply(race({ pawns: [atStart, atStart] }), 0, makeOne(5))).toMatchObject(illegalAction);
    const state = race({ pawns: [atStart, atStart], dice: [1, 3] });
    expect(apply(state, 0, makeOne(1))).toMatchObject(illegalAction);
    expect(apply(state, 0, makeOne(6))).toMatchObject(illegalAction);
  });
});

describe('the end', () => {
  const nearlyHome = (rules: Partial<Rules> = {}) =>
    race({
      pawns: [
        [24, 24, 24, 20],
        [24, 24, 10, -1],
        [24, 24, 12, -1],
      ],
      dice: [4, 2],
      rules,
    });

  test('the fourth pawn home wins at once, with a die left', () => {
    const over = ok(apply(nearlyHome(), 0, move(3, 4)));
    expect(over).toMatchObject({ phase: 'matchOver', winner: 0, race: { dice: [] } });
  });

  test('the others rank by pawns at home, then by the steps left', () => {
    const over = ok(apply(nearlyHome(), 0, move(3, 4)));
    expect(rankingOf(over)).toEqual([
      { seat: 0, place: 1, pointsLeft: 0 },
      { seat: 2, place: 2, pointsLeft: 2 },
      { seat: 1, place: 3, pointsLeft: 2 },
    ]);
  });

  test('a match of more rounds starts a new race', () => {
    const over = ok(apply(nearlyHome({ match: 'bestOf3' }), 0, move(3, 4)));
    expect(over).toMatchObject({ phase: 'roundOver', scores: [1, 0, 0] });
    const next = ok(apply(over, 0, { type: 'nextRound' }));
    expect(next).toMatchObject({ round: 2, turn: 1, race: { seats: [1, 2, 0] } });
  });

  test('when the match time is up, whoever is closest wins after this turn', () => {
    const state = race({
      pawns: [
        [23, 23, 23, 23],
        [24, 3, -1, -1],
      ],
      dice: [6],
      turn: 1,
      rules: { duration: 5 },
    });
    const over = play(state, [
      [0, { type: 'timeUp' }],
      [1, move(1, 6)],
    ]);
    expect(over).toMatchObject({ phase: 'matchOver', winner: 1 });
  });
});

describe('timeouts and players who leave', () => {
  test('the server rolls and moves the pawn in front', () => {
    const state = race({ pawns: [[4, 9, -1, -1], atStart] });
    const after = ok(apply(state, 0, { type: 'timeout' }));
    expect(after).toMatchObject({ turn: 1, timeouts: [1, 0], race: { dice: [] } });
    const [first, second] = stepsOf(after, 0) as number[];
    expect(first).toBe(4);
    expect(second).toBeGreaterThanOrEqual(11);
  });

  test('a die that is left goes to the pawn in front that is not home', () => {
    const state = race({ pawns: [[24, 23, 9, -1], atStart], dice: [3, 5] });
    expect(stepsOf(ok(apply(state, 0, { type: 'timeout' })), 0)).toEqual([24, 24, 14, -1]);
  });

  test('a timeout can win the match', () => {
    const state = race({ pawns: [[24, 24, 24, 23], atStart], dice: [3, 5] });
    expect(ok(apply(state, 0, { type: 'timeout' }))).toMatchObject({
      phase: 'matchOver',
      winner: 0,
    });
  });

  test('a player who leaves takes their pawns and dice off the board, the carts stay', () => {
    const state = race({ pawns: [atStart, [3, 4, -1, -1], atStart], dice: [3, 5], turn: 1 });
    const after = ok(apply(state, 1, { type: 'forfeit' }));
    expect(after).toMatchObject({ turn: 2, race: { seats: [0, 1, 2], dice: [] } });
    expect(stepsOf(after, 1)).toEqual([]);
    expect(rankingOf(after).at(-1)).toMatchObject({ seat: 1 });
  });

  test('someone else leaving keeps the dice of the player on turn', () => {
    const state = race({ pawns: [atStart, atStart, atStart], dice: [3, 5] });
    expect(ok(apply(state, 1, { type: 'forfeit' })).race?.dice).toEqual([3, 5]);
  });
});

test('everyone sees the board and the dice, nobody the state of the dice to come', () => {
  const state = race({ pawns: [atStart, atStart], dice: [3, 5] });
  for (const view of [viewFor(state, 0), viewFor(state, 1), spectatorView(state)]) {
    expect(view.race).toEqual(state.race);
    expect(view).not.toHaveProperty('rngState');
  }
});

test('a room saved before Siji-do existed plays on', () => {
  const state = table({ hands: [['laut-1-a', 'laut-3-a'], []], top: 'laut-7-a' });
  delete (state as Partial<GameState>).race;
  expect(viewFor(state, 0).race).toBeNull();
  expect(ok(apply(state, 0, { type: 'play', cardId: 'laut-1-a' })).race).toBeNull();
});
