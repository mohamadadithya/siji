import { describe, expect, test } from 'vitest';
import {
  apply,
  cellOf,
  createGame,
  defaultRules,
  homeSteps,
  isSafe,
  raceMoves,
  rankingOf,
  ringLength,
  spectatorView,
  viewFor,
} from '../src/index';
import type { Action, GameEvent, GameState, Rules, Seat } from '../src/index';
import { ok, play, table } from './helpers';

const illegalAction = { ok: false, code: 'illegal_action' };

type Setup = {
  // Steps of every pawn per seat: -1 in the cart, 29 home.
  pawns: number[][];
  die?: number;
  shouts?: boolean[];
  sixes?: number;
  turn?: Seat;
  out?: boolean[];
  rules?: Partial<Rules>;
};
// The small board: 28 cells around, the lane from step 27, home at 29. With two players the first
// seat starts on cell 0 and the second on 14.
function race({ pawns, die, sixes = 0, shouts, turn = 0, out, rules = {} }: Setup): GameState {
  const seats = pawns.map((_, seat) => seat as Seat);
  return {
    ...table({
      hands: pawns.map(() => []),
      top: 'koral-1-a',
      turn,
      ...(out && { out }),
      rules: { game: 'sijido', board: 'near', ...rules },
    }),
    discard: [],
    race: {
      arm: 3,
      seats,
      pawns: pawns.map((row) => row.map((steps) => ({ steps }))),
      die: die ?? null,
      sixes,
      shouts: shouts ?? pawns.map(() => true),
    },
  };
}
const roll: Action = { type: 'roll' };
const move = (pawn: number): Action => ({ type: 'move', pawn });
const makeOne: Action = { type: 'makeOne' };
const stepsOf = (state: GameState, seat: Seat) =>
  state.race?.pawns[seat]?.map(({ steps }) => steps);
function eventsOf(state: GameState, seat: Seat, action: Action): GameEvent[] {
  const result = apply(state, seat, action);
  if (!result.ok) expect.fail(result.code);
  return result.events;
}
const atStart = [0, -1, -1, -1];

describe('the start of a round', () => {
  const start = (players: number, board: Rules['board'] = 'near') =>
    apply(createGame({ ...defaultRules, game: 'sijido', board }, [1, 2, 3, 4], players), 0, {
      type: 'nextRound',
    });

  test.each([
    ['near', 28, 29],
    ['middle', 36, 38],
    ['far', 52, 56],
  ] as const)('the %s board: %i cells around, %i steps to get home', (board, ring, home) => {
    const { race: started } = ok(start(4, board));
    if (!started) throw new Error('expected a race');
    expect([ringLength(started), homeSteps(started)]).toEqual([ring, home]);
    // Every player starts on a corner of their own, a quarter of the ring apart.
    const starts = started.seats.map((seat) => cellOf(started, seat, 0));
    expect(starts).toEqual([0, ring / 4, ring / 2, (ring / 4) * 3]);
    expect(starts.every((cell) => isSafe(started, cell))).toBe(true);
  });

  test('two players start opposite each other', () => {
    const { race: started } = ok(start(2));
    if (!started) throw new Error('expected a race');
    expect(started.seats.map((seat) => cellOf(started, seat, 0))).toEqual([0, 14]);
  });

  test.each([2, 3, 4])('%i players start with every pawn in the cart', (players) => {
    const state = ok(start(players));
    const order = state.race?.seats ?? [];
    expect(order[0]).toBe(state.turn);
    expect(order.map((seat) => stepsOf(state, seat))).toEqual(
      Array(players).fill([-1, -1, -1, -1]),
    );
    expect(state.race).toMatchObject({ die: null, shouts: Array(players).fill(true) });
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
      ...race({ pawns: [[29, 29, 29, 29], atStart] }),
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
  test('starts with one roll of the die', () => {
    const state = race({ pawns: [atStart, atStart] });
    expect(apply(state, 0, move(0))).toMatchObject(illegalAction);
    const rolled = ok(apply(state, 0, roll));
    const die = rolled.race?.die ?? 0;
    expect(die).toBeGreaterThanOrEqual(1);
    expect(die).toBeLessThanOrEqual(6);
    expect(eventsOf(state, 0, roll)).toEqual([{ type: 'rolled', seat: 0, die, stuck: false }]);
    expect(rolled.turn).toBe(0);
    expect(apply(rolled, 0, roll)).toMatchObject(illegalAction);
  });

  test('moves one pawn by the die, and ends', () => {
    const state = race({ pawns: [[2, 5, -1, -1], atStart], die: 5 });
    const after = ok(apply(state, 0, move(1)));
    expect(stepsOf(after, 0)).toEqual([2, 10, -1, -1]);
    expect(after).toMatchObject({ turn: 1, race: { die: null } });
  });

  test('a 6 earns another roll, on the ring and out of the cart', () => {
    const state = race({ pawns: [[2, -1, -1, -1], atStart], die: 6 });
    for (const pawn of [0, 1]) {
      const after = ok(apply(state, 0, move(pawn)));
      expect(after).toMatchObject({ turn: 0, race: { die: null } });
      expect(apply(after, 0, roll).ok).toBe(true);
    }
    // Not when "Siji!" made it a 1.
    const one = ok(apply(state, 0, makeOne));
    expect(ok(apply(one, 0, move(0)))).toMatchObject({ turn: 1 });
  });

  test('kicking someone out and bringing a pawn home each earn another roll', () => {
    const kick = race({
      pawns: [
        [13, -1, -1, -1],
        [3, -1, -1, -1],
      ],
      die: 4,
    });
    expect(ok(apply(kick, 0, move(0)))).toMatchObject({ turn: 0, race: { die: null } });
    const home = race({ pawns: [[27, 3, -1, -1], atStart], die: 2 });
    expect(ok(apply(home, 0, move(0)))).toMatchObject({ turn: 0, race: { die: null } });
    // Also with the 1 of "Siji!".
    const shouted = ok(apply(race({ pawns: [[28, 3, -1, -1], atStart], die: 4 }), 0, makeOne));
    expect(ok(apply(shouted, 0, move(0)))).toMatchObject({ turn: 0, race: { die: null } });
  });

  test('the third 6 in a row is lost, and the next turn counts from zero', () => {
    const seen = new Set<number>();
    for (let seed = 1; seed < 100; seed++) {
      const state = {
        ...race({ pawns: [[2, -1, -1, -1], atStart], sixes: 2 }),
        rngState: [seed * 40_000_003, 2, 3, 4],
      };
      const after = ok(apply(state, 0, roll));
      const [event] = eventsOf(state, 0, roll);
      if (event?.type !== 'rolled') throw new Error('expected a roll');
      seen.add(event.die);
      if (event.die === 6) {
        expect(event).toMatchObject({ stuck: true, third: true });
        expect(after).toMatchObject({ turn: 1, race: { die: null, sixes: 0 } });
        expect(stepsOf(after, 0)).toEqual([2, -1, -1, -1]);
      } else {
        expect(event).not.toHaveProperty('third');
        expect(after).toMatchObject({ turn: 0, race: { die: event.die, sixes: 0 } });
      }
    }
    expect(seen.has(6) && seen.size > 1).toBe(true);
  });

  test('only a 6 takes a pawn out of the cart, onto the start', () => {
    const six = race({ pawns: [atStart, atStart], die: 6 });
    expect(eventsOf(six, 0, move(3))).toEqual([
      { type: 'moved', seat: 0, pawn: 3, from: -1, to: 0, home: false },
    ]);
    const five = race({ pawns: [atStart, atStart], die: 5 });
    expect(apply(five, 0, move(3))).toMatchObject(illegalAction);
  });

  test('a roll that moves nothing ends the turn', () => {
    // One random state after another, until both outcomes were seen.
    const seen = new Set<boolean>();
    for (let seed = 1; seed < 100; seed++) {
      const state = {
        ...race({ pawns: [[29, -1, -1, -1], atStart] }),
        rngState: [seed * 40_000_003, 2, 3, 4],
      };
      const after = ok(apply(state, 0, roll));
      const [event] = eventsOf(state, 0, roll);
      if (event?.type !== 'rolled') throw new Error('expected a roll');
      seen.add(event.stuck);
      expect(event.stuck).toBe(event.die !== 6);
      expect(after).toMatchObject(
        event.stuck ? { turn: 1, race: { die: null } } : { turn: 0, race: { die: 6 } },
      );
    }
    expect(seen.size).toBe(2);
  });

  test('getting home takes the exact number, and a pawn at home stays there', () => {
    const exact = race({ pawns: [[27, 28, 3, 3], atStart], die: 2 });
    expect(stepsOf(ok(apply(exact, 0, move(0))), 0)).toEqual([29, 28, 3, 3]);
    expect(apply(exact, 0, move(1))).toMatchObject(illegalAction);
    // In the lane a smaller number still moves a pawn up.
    const short = race({ pawns: [[27, 28, 3, 3], atStart], die: 1 });
    expect(stepsOf(ok(apply(short, 0, move(0))), 0)).toEqual([28, 28, 3, 3]);
    const state = race({ pawns: [[27, 29, 3, 3], atStart], die: 6 });
    expect(apply(state, 0, move(0))).toMatchObject(illegalAction);
    expect(apply(state, 0, move(1))).toMatchObject(illegalAction);
    expect(apply(state, 0, move(4))).toMatchObject(illegalAction);
  });

  test('only the player on turn moves, and card moves are not part of this game', () => {
    const state = race({ pawns: [atStart, atStart], die: 1 });
    expect(apply(state, 1, move(0))).toMatchObject({ code: 'not_your_turn' });
    expect(apply(state, 0, { type: 'draw' })).toMatchObject(illegalAction);
    const cards = table({ hands: [['laut-1-a'], ['laut-2-a']], top: 'laut-7-a' });
    for (const action of [roll, move(0), makeOne]) {
      expect(apply(cards, 0, action)).toMatchObject(illegalAction);
    }
  });

  test('a second tap with the old rev is refused', () => {
    const state = race({ pawns: [atStart, atStart], die: 2 });
    const tap: Action = { type: 'move', pawn: 0, rev: state.rev };
    expect(apply(ok(apply(state, 0, tap)), 0, tap)).toMatchObject({ code: 'stale_rev' });
  });
});

describe('kicking', () => {
  // Seat 1 starts on cell 14, so 3 steps there is cell 17. Its star is on cell 16.
  test('sends the pawn on the cell back to its cart, and gives "Siji!" back', () => {
    const state = race({
      pawns: [
        [13, -1, -1, -1],
        [3, 5, -1, -1],
      ],
      die: 4,
      shouts: [true, false],
    });
    const after = ok(apply(state, 0, move(0)));
    expect(stepsOf(after, 0)).toEqual([17, -1, -1, -1]);
    expect(stepsOf(after, 1)).toEqual([-1, 5, -1, -1]);
    expect(after.race?.shouts).toEqual([true, true]);
    expect(eventsOf(state, 0, move(0))).toEqual([
      { type: 'moved', seat: 0, pawn: 0, from: 13, to: 17, home: false },
      { type: 'kicked', seat: 1, pawn: 0, from: 0 },
    ]);
  });

  test.each([
    ['a start', 10, 0],
    ['a star', 12, 2],
    ['the star of an arm nobody starts from', 5, 23],
  ])('nobody is kicked on %s', (_, from, rival) => {
    const state = race({
      pawns: [
        [from, -1, -1, -1],
        [rival, -1, -1, -1],
      ],
      die: 4,
    });
    expect(stepsOf(ok(apply(state, 0, move(0))), 1)).toEqual([rival, -1, -1, -1]);
  });

  test('two pawns of one player on a cell are a fort: others share the cell, and it ends with one pawn', () => {
    const state = race({
      pawns: [
        [13, -1, -1, -1],
        [3, 3, -1, -1],
      ],
      die: 4,
    });
    const shared = ok(apply(state, 0, move(0)));
    expect(shared).toMatchObject({ turn: 1 });
    expect(stepsOf(shared, 0)).toEqual([17, -1, -1, -1]);
    expect(stepsOf(shared, 1)).toEqual([3, 3, -1, -1]);
    const alone = race({
      pawns: [
        [13, -1, -1, -1],
        [3, 4, -1, -1],
      ],
      die: 4,
    });
    expect(stepsOf(ok(apply(alone, 0, move(0))), 1)).toEqual([-1, 4, -1, -1]);
  });

  test('a fort does not protect someone else on its cell', () => {
    const state = race({
      pawns: [
        [10, -1, -1, -1],
        [5, 5, -1, -1],
        [26, -1, -1, -1],
      ],
      die: 2,
    });
    // With three players seat 1 starts on cell 7 and seat 2 on cell 14: all meet on cell 12.
    expect(stepsOf(ok(apply(state, 0, move(0))), 1)).toEqual([5, 5, -1, -1]);
    expect(stepsOf(ok(apply(state, 0, move(0))), 2)).toEqual([-1, -1, -1, -1]);
  });

  test('nobody is kicked on the way past, or by their own pawns', () => {
    const past = race({
      pawns: [
        [13, 17, -1, -1],
        [1, -1, -1, -1],
      ],
      die: 4,
    });
    const after = ok(apply(past, 0, move(0)));
    expect(stepsOf(after, 0)).toEqual([17, 17, -1, -1]);
    expect(stepsOf(after, 1)).toEqual([1, -1, -1, -1]);
  });

  test('a pawn turns into its own lane, where nobody meets it', () => {
    // Cell 27 is one step before the start of seat 0, which that pawn never reaches.
    const state = race({
      pawns: [
        [25, -1, -1, -1],
        [13, -1, -1, -1],
      ],
      die: 2,
    });
    const after = ok(apply(state, 0, move(0)));
    expect(stepsOf(after, 0)).toEqual([27, -1, -1, -1]);
    expect(stepsOf(after, 1)).toEqual([13, -1, -1, -1]);
    const rival = race({
      pawns: [
        [27, -1, -1, -1],
        [12, -1, -1, -1],
      ],
      die: 1,
      turn: 1,
    });
    expect(stepsOf(ok(apply(rival, 1, move(0))), 0)).toEqual([27, -1, -1, -1]);
  });

  test('raceMoves: every pawn that is not home, with who would be kicked', () => {
    const state = race({
      pawns: [
        [13, 29, 29, -1],
        [3, -1, -1, -1],
      ],
      die: 4,
    });
    expect(state.race && raceMoves(state.race, 0)).toEqual([
      { pawn: 0, to: 17, kicks: [{ seat: 1, pawn: 0 }] },
    ]);
    expect(state.race && raceMoves({ ...state.race, die: 6 }, 0)).toEqual([
      { pawn: 0, to: 19, kicks: [] },
      { pawn: 3, to: 0, kicks: [] },
    ]);
  });
});

describe('"Siji!"', () => {
  test('turns the die into a 1, once', () => {
    const state = race({ pawns: [[3, -1, -1, -1], atStart], die: 5 });
    const after = ok(apply(state, 0, makeOne));
    expect(after).toMatchObject({ turn: 0, race: { die: 1, shouts: [false, true] } });
    expect(eventsOf(state, 0, makeOne)).toEqual([{ type: 'madeOne', seat: 0, die: 5 }]);
    expect(stepsOf(ok(apply(after, 0, move(0))), 0)).toEqual([4, -1, -1, -1]);
    const used = race({ pawns: [atStart, atStart], die: 5, shouts: [false, true] });
    expect(apply(used, 0, makeOne)).toMatchObject(illegalAction);
  });

  test('not when a 1 would leave the player without a move', () => {
    const state = race({ pawns: [[29, -1, -1, -1], atStart], die: 6 });
    expect(apply(state, 0, makeOne)).toMatchObject(illegalAction);
  });

  test('not before the roll, or on a 1', () => {
    expect(apply(race({ pawns: [atStart, atStart] }), 0, makeOne)).toMatchObject(illegalAction);
    const state = race({ pawns: [atStart, atStart], die: 1 });
    expect(apply(state, 0, makeOne)).toMatchObject(illegalAction);
  });
});

describe('the end', () => {
  const nearlyHome = (rules: Partial<Rules> = {}) =>
    race({
      pawns: [
        [29, 29, 29, 25],
        [29, 29, 10, -1],
        [29, 29, 12, -1],
      ],
      die: 4,
      rules,
    });

  test('the fourth pawn home wins at once', () => {
    const over = ok(apply(nearlyHome(), 0, move(3)));
    expect(over).toMatchObject({ phase: 'matchOver', winner: 0, race: { die: null } });
  });

  test('the others rank by pawns at home, then by the steps left', () => {
    const over = ok(apply(nearlyHome(), 0, move(3)));
    expect(rankingOf(over)).toEqual([
      { seat: 0, place: 1, pointsLeft: 0 },
      { seat: 2, place: 2, pointsLeft: 2 },
      { seat: 1, place: 3, pointsLeft: 2 },
    ]);
  });

  test('a match of more rounds starts a new race', () => {
    const over = ok(apply(nearlyHome({ match: 'bestOf3' }), 0, move(3)));
    expect(over).toMatchObject({ phase: 'roundOver', scores: [1, 0, 0] });
    const next = ok(apply(over, 0, { type: 'nextRound' }));
    expect(next).toMatchObject({ round: 2, turn: 1, race: { seats: [1, 2, 0] } });
  });

  test('when the match time is up, whoever is closest wins after this turn', () => {
    const state = race({
      pawns: [
        [28, 28, 28, 28],
        [29, 3, -1, -1],
      ],
      die: 5,
      turn: 1,
      rules: { duration: 5 },
    });
    const over = play(state, [
      [0, { type: 'timeUp' }],
      [1, move(1)],
    ]);
    expect(over).toMatchObject({ phase: 'matchOver', winner: 1 });
  });
});

describe('timeouts and players who leave', () => {
  test('the server rolls and moves the pawn in front', () => {
    const state = race({ pawns: [[4, 9, -1, -1], atStart] });
    const after = ok(apply(state, 0, { type: 'timeout' }));
    expect(after).toMatchObject({ turn: 1, timeouts: [1, 0], race: { die: null } });
    const [first, second] = stepsOf(after, 0) as number[];
    expect(first).toBe(4);
    expect(second).toBeGreaterThanOrEqual(10);
  });

  test('after the roll it moves the pawn in front that is not home', () => {
    const state = race({ pawns: [[29, 28, 9, -1], atStart], die: 1 });
    const moved = eventsOf(state, 0, { type: 'timeout' }).find(({ type }) => type === 'moved');
    expect(moved).toMatchObject({ pawn: 1, from: 28, to: 29, home: true });
  });

  test('without a pawn that can move, a timeout is only the roll', () => {
    const state = race({ pawns: [[29, -1, -1, -1], atStart] });
    const after = ok(apply(state, 0, { type: 'timeout' }));
    expect(after).toMatchObject({ turn: 1, race: { die: null } });
  });

  test('a timeout passes the turn when the die moves nothing, as in a match from older rules', () => {
    const state = race({ pawns: [[29, 28, -1, -1], atStart], die: 3 });
    expect(ok(apply(state, 0, { type: 'timeout' }))).toMatchObject({
      turn: 1,
      race: { die: null },
    });
  });

  test('a timeout after a 6 plays the extra roll too', () => {
    const state = race({ pawns: [[2, -1, -1, -1], atStart], die: 6 });
    const result = apply(state, 0, { type: 'timeout' });
    if (!result.ok) throw new Error(result.code);
    expect(result.state).toMatchObject({ turn: 1, timeouts: [1, 0], race: { die: null } });
    expect(result.events.filter(({ type }) => type === 'rolled').length).toBeGreaterThan(0);
  });

  test('a timeout can win the match', () => {
    const state = race({ pawns: [[29, 29, 29, 28], atStart], die: 1 });
    expect(ok(apply(state, 0, { type: 'timeout' }))).toMatchObject({
      phase: 'matchOver',
      winner: 0,
    });
  });

  test('a player who leaves takes their pawns and the die off the board, the carts stay', () => {
    const state = race({ pawns: [atStart, [3, 4, -1, -1], atStart], die: 3, turn: 1 });
    const after = ok(apply(state, 1, { type: 'forfeit' }));
    expect(after).toMatchObject({ turn: 2, race: { seats: [0, 1, 2], die: null } });
    expect(stepsOf(after, 1)).toEqual([]);
    expect(rankingOf(after).at(-1)).toMatchObject({ seat: 1 });
  });

  test('someone else leaving keeps the die of the player on turn', () => {
    const state = race({ pawns: [atStart, atStart, atStart], die: 3 });
    expect(ok(apply(state, 1, { type: 'forfeit' })).race?.die).toBe(3);
  });
});

test('everyone sees the board and the die, nobody the rolls to come', () => {
  const state = race({ pawns: [atStart, atStart], die: 3 });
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
