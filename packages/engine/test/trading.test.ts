import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import {
  apply,
  buildingCost,
  cellKind,
  createGame,
  defaultRules,
  groupOf,
  isCity,
  marketMoves,
  rankingOf,
  rentFor,
  rentOf,
  seatLimit,
  spectatorView,
  propertyAt,
  properties,
  chances,
  funds,
  valueOf,
  viewFor,
  worthOf,
} from '../src/index';
import type {
  Action,
  GameEvent,
  GameState,
  Market,
  PaymentReason,
  Phase,
  Rules,
  Seat,
  Surprise,
} from '../src/index';
import { randomInt } from '../src/rng';
import { ok, play, table } from './helpers';
import { check, rngArbitrary, rulesArbitrary, runMatch } from './simulation';

const illegalAction = { ok: false, code: 'illegal_action' };

// Names for the properties these tests use, by number.
const tahu = 0;
const bakwan = 1;
const pisang = 2;
const risoles = 3;
const pukis = 4;
const cubit = 5;
const bakso = 12;
const soto = 13;
const sate = 14;
const padang = 15;
const station = 16;
const harbor = 17;
const power = 18;
const water = 19;

const deckOf = (card: Surprise): Surprise[] =>
  (funds as Surprise[]).includes(card) ? funds : chances;

// Random numbers that make the next roll these dice, and then draw this card.
function rngFor(dice: [number, number][], card?: Surprise): number[] {
  const wanted = dice.flat().map((die) => [6, die - 1] as const);
  const draws = card ? [...wanted, [8, deckOf(card).indexOf(card)] as const] : wanted;
  for (let seed = 1; seed < 1_000_000; seed++) {
    // Small seeds look alike, see warmUp in the engine.
    const start = [1, 2, 3, 4].map((salt) => Math.imul(seed, 2654435761 * salt) >>> 0);
    const rngState = [...start];
    if (draws.every(([n, value]) => randomInt(rngState, n) === value)) return start;
  }
  throw new Error('No seed rolls these dice');
}

type Setup = {
  coins: number[];
  cells?: number[];
  // Who has which properties, as [property] or [property, level].
  owned?: [property: number, level?: number][][];
  dice?: [number, number][]; // the next rolls
  card?: Surprise; // drawn after them
  phase?: Phase;
  turn?: Seat;
  out?: boolean[];
  lap?: number;
  market?: Partial<Market>;
  rules?: Partial<Rules>;
};
function market(setup: Setup): GameState {
  const { coins, cells, owned = [], dice, card, phase = 'turn', turn = 0, out, lap = 1 } = setup;
  const places: Market['properties'] = properties.map(() => ({ owner: null, level: 0 }));
  owned.forEach((own, seat) => {
    for (const [property, level = 0] of own) places[property] = { owner: seat as Seat, level };
  });
  return {
    ...table({
      hands: coins.map(() => []),
      top: 'koral-1-a',
      turn,
      ...(out && { out }),
      rules: { game: 'juragan', ...setup.rules },
    }),
    discard: [],
    phase,
    market: {
      seats: coins.map((_, seat) => seat as Seat),
      lap,
      cells: cells ?? coins.map(() => 0),
      coins,
      properties: places,
      shouts: coins.map(() => false),
      jailed: coins.map(() => 0),
      offersLeft: coins.map(() => 3),
      ledger: [],
      dice: null,
      doubles: 0,
      card: null,
      debt: null,
      offer: null,
      ...setup.market,
    },
    ...(dice && { rngState: rngFor(dice, card) }),
  };
}

const roll: Action = { type: 'roll' };
const buy: Action = { type: 'buy' };
const pass: Action = { type: 'pass' };
const endTurn: Action = { type: 'endTurn' };
const timeout: Action = { type: 'timeout' };
const forfeit: Action = { type: 'forfeit' };
const payRent = (siji: boolean): Action => ({ type: 'payRent', siji });
const sell = (property: number): Action => ({ type: 'sell', property });
const build = (property: number): Action => ({ type: 'build', property });
const offerSwap = (give: number, take: number): Action => ({ type: 'offerSwap', give, take });
const answerSwap = (accept: boolean): Action => ({ type: 'answerSwap', accept });

function marketOf(state: GameState): Market {
  if (!state.market) throw new Error('expected a market');
  return state.market;
}
function eventsOf(state: GameState, seat: Seat, action: Action): GameEvent[] {
  const result = apply(state, seat, action);
  if (!result.ok) expect.fail(result.code);
  return result.events;
}
const paid = (from: Seat | null, to: Seat | null, amount: number, reason: PaymentReason) => ({
  type: 'paid',
  from,
  to,
  amount,
  reason,
});
const ownerOf = (state: GameState, property: number) => marketOf(state).properties[property]?.owner;

describe('the board', () => {
  // The table of docs/rencana-fitur.md: cell, price, cost of a house, and the highest rent.
  test.each([
    [1, 'koral', 6, 3, 56],
    [2, 'koral', 7, 4, 56],
    [4, 'koral', 8, 4, 56],
    [6, 'koral', 9, 5, 56],
    [8, 'kunyit', 10, 5, 84],
    [10, 'kunyit', 11, 6, 84],
    [11, 'kunyit', 12, 6, 84],
    [13, 'kunyit', 13, 7, 84],
    [15, 'laut', 14, 7, 112],
    [16, 'laut', 15, 8, 112],
    [18, 'laut', 16, 8, 112],
    [20, 'laut', 17, 9, 112],
    [22, 'plum', 18, 9, 140],
    [24, 'plum', 20, 10, 140],
    [25, 'plum', 22, 11, 168],
    [27, 'plum', 24, 12, 168],
  ])('the city on cell %i: %s, costs %i, %i a house, rent up to %i', (...row) => {
    const [cell, group, price, cost, highest] = row;
    const city = propertyAt(cell);
    expect(properties[city]).toMatchObject({ cell, group, price });
    expect(isCity(city)).toBe(true);
    expect(buildingCost(city, 1)).toBe(cost);
    expect(rentFor(city, 4, 3)).toBe(highest);
  });

  test('the other cells', () => {
    const special = Array.from({ length: 28 }, (_, cell) => cell)
      .filter((cell) => !isCity(propertyAt(cell)))
      .map((cell) => `${cell} ${groupOf(propertyAt(cell)) ?? cellKind(cell)}`);
    expect(special).toEqual([
      '0 gate',
      '3 incomeTax',
      '5 transport',
      '7 jail',
      '9 fund',
      '12 utility',
      '14 rest',
      '17 chance',
      '19 transport',
      '21 police',
      '23 utility',
      '26 propertyTax',
    ]);
  });

  test('the rent of a city grows with the cities in its color and with its level', () => {
    const one = marketOf(market({ coins: [0, 0], owned: [[[tahu]]] }));
    expect(rentOf(one, tahu)).toBe(2);
    const more = marketOf(market({ coins: [0, 0], owned: [[[tahu, 2], [bakwan], [pukis]]] }));
    expect([tahu, bakwan, pukis, cubit].map((city) => rentOf(more, city))).toEqual([16, 4, 3, 0]);
    expect([0, 1, 2, 3].map((level) => rentFor(tahu, 1, level))).toEqual([2, 4, 8, 14]);
  });

  test('transport costs more for both, and utilities count the dice', () => {
    const rents = (owned: [number][], dice: [number, number] | null = null) => {
      const now = marketOf(market({ coins: [0, 0], owned: [owned], market: { dice } }));
      return owned.map(([property]) => rentOf(now, property));
    };
    expect(rents([[station]])).toEqual([6]);
    expect(rents([[station], [harbor]])).toEqual([12, 12]);
    expect(rents([[power]], [2, 3])).toEqual([5]);
    expect(rents([[power], [water]], [6, 5])).toEqual([22, 22]);
    expect(rents([[power]])).toEqual([7]);
  });
});

describe('the start of a round', () => {
  const start = (players: number, rules: Partial<Rules> = {}) =>
    apply(createGame({ ...defaultRules, game: 'juragan', ...rules }, [1, 2, 3, 4], players), 0, {
      type: 'nextRound',
    });

  test.each([
    [15, [60, 64, 68, 72]],
    [10, [60, 63, 66, 69]],
  ] as const)('%i laps: going later brings more coins', (laps, coins) => {
    for (const players of [2, 3, 4]) {
      const state = ok(start(players, { laps }));
      const { seats, ...rest } = marketOf(state);
      expect(seats[0]).toBe(state.turn);
      expect(seats.map((seat) => rest.coins[seat])).toEqual(coins.slice(0, players));
      expect(rest).toMatchObject({
        lap: 1,
        cells: Array(players).fill(0),
        shouts: Array(players).fill(true),
        offersLeft: Array(players).fill(3),
        dice: null,
      });
      expect(state).toMatchObject({ phase: 'turn', drawPile: [], discard: [] });
    }
  });

  test('five players do not fit', () => {
    expect(seatLimit({ ...defaultRules, game: 'juragan' })).toBe(4);
    expect(start(5)).toMatchObject(illegalAction);
  });

  test('a card game after it has its whole deck again', () => {
    const over = market({ coins: [5, 9], phase: 'matchOver' });
    const next = play(over, [
      [0, { type: 'setRules', rules: defaultRules }],
      [0, { type: 'nextRound' }],
    ]);
    expect(next.market).toBeNull();
    expect([...next.hands.flat(), ...next.drawPile, ...next.discard]).toHaveLength(108);
  });
});

describe('the roll', () => {
  test('moves the player by both dice', () => {
    const state = market({ coins: [20, 20], dice: [[1, 3]] });
    expect(eventsOf(state, 0, roll)).toEqual([
      { type: 'rolledDice', seat: 0, dice: [1, 3] },
      { type: 'walked', seat: 0, from: 0, to: 4 },
    ]);
    const next = ok(apply(state, 0, roll));
    expect(next).toMatchObject({ phase: 'buy', turn: 0 });
    expect(marketOf(next)).toMatchObject({ cells: [4, 0], dice: [1, 3] });
  });

  test('passing the gate or stopping there brings 10 coins', () => {
    const passing = market({ coins: [0, 20], cells: [25, 0], dice: [[1, 4]] });
    expect(eventsOf(passing, 0, roll)).toContainEqual(paid(null, 0, 10, 'gate'));
    const stopping = market({ coins: [0, 20], cells: [25, 0], dice: [[1, 2]] });
    expect(marketOf(ok(apply(stopping, 0, roll)))).toMatchObject({
      coins: [10, 20],
      cells: [0, 0],
    });
  });

  test('a double gives one more roll, after the cell is dealt with', () => {
    const state = market({ coins: [20, 20], dice: [[2, 2]] });
    const bought = play(state, [
      [0, roll],
      [0, buy],
    ]);
    expect(bought).toMatchObject({ phase: 'turn', turn: 0 });
    expect(ownerOf(bought, pisang)).toBe(0);
  });

  test('the third double in a row is not walked: straight to jail', () => {
    const state = market({
      coins: [20, 20],
      cells: [24, 0],
      dice: [[2, 2]],
      market: { doubles: 2 },
    });
    expect(eventsOf(state, 0, roll)).toEqual([
      { type: 'rolledDice', seat: 0, dice: [2, 2], third: true },
      { type: 'jailed', seat: 0 },
    ]);
    const next = ok(apply(state, 0, roll));
    expect(next.turn).toBe(1);
    expect(marketOf(next)).toMatchObject({
      cells: [7, 0],
      jailed: [2, 0],
      coins: [20, 20],
      doubles: 0,
      dice: null,
    });
  });
});

describe('a property', () => {
  test('is for sale at its price, and can be passed up', () => {
    const state = market({ coins: [20, 20], dice: [[1, 3]] });
    const landed = ok(apply(state, 0, roll));
    expect(eventsOf(landed, 0, buy)).toEqual([
      { type: 'bought', seat: 0, property: pisang },
      paid(0, null, 8, 'purchase'),
    ]);
    const bought = ok(apply(landed, 0, buy));
    expect(bought).toMatchObject({ phase: 'closing', turn: 0 }); // may build on it already
    expect(marketOf(bought)).toMatchObject({
      coins: [12, 20],
      ledger: [{ lap: 1, from: 0, to: null, amount: 8, reason: 'purchase' }],
    });
    const passed = ok(apply(landed, 0, pass));
    expect(ownerOf(passed, pisang)).toBeNull();
    expect(passed.turn).toBe(1);
  });

  test('that costs too much is not offered', () => {
    const state = market({ coins: [7, 20], dice: [[1, 3]] });
    expect(ok(apply(state, 0, roll))).toMatchObject({ phase: 'turn', turn: 1 });
  });

  test('of your own costs nothing', () => {
    const state = market({ coins: [7, 20], owned: [[[pisang]]], dice: [[1, 3]] });
    expect(marketOf(ok(apply(state, 0, roll))).coins).toEqual([7, 20]);
  });

  test('of a rival takes the rent by itself', () => {
    const state = market({ coins: [20, 20], owned: [[], [[pisang, 1], [tahu]]], dice: [[1, 3]] });
    expect(eventsOf(state, 0, roll)).toContainEqual(paid(0, 1, 8, 'rent'));
    expect(marketOf(ok(apply(state, 0, roll))).coins).toEqual([12, 28]);
  });

  test('of a player in jail still earns rent', () => {
    const state = market({
      coins: [20, 20],
      owned: [[], [[pisang]]],
      dice: [[1, 3]],
      market: { jailed: [0, 2] },
    });
    expect(marketOf(ok(apply(state, 0, roll))).coins).toEqual([18, 22]);
  });
});

describe('"Siji!"', () => {
  const landed = () =>
    ok(
      apply(
        market({
          coins: [20, 20],
          owned: [[], [[pisang, 1], [tahu]]],
          dice: [[1, 3]],
          market: { shouts: [true, true] },
        }),
        0,
        roll,
      ),
    );

  test('pays one coin of rent, once', () => {
    expect(landed()).toMatchObject({ phase: 'rent', turn: 0 });
    expect(eventsOf(landed(), 0, payRent(true))).toEqual([
      { type: 'haggled', seat: 0, rent: 8 },
      paid(0, 1, 1, 'rent'),
    ]);
    const next = ok(apply(landed(), 0, payRent(true)));
    expect(marketOf(next)).toMatchObject({ coins: [19, 21], shouts: [false, true] });
  });

  test('can be kept by paying in full', () => {
    const next = ok(apply(landed(), 0, payRent(false)));
    expect(marketOf(next)).toMatchObject({ coins: [12, 28], shouts: [true, true] });
  });

  test('comes back at the parking lot, one at most', () => {
    const state = market({ coins: [20, 20], cells: [10, 0], dice: [[1, 3]] });
    expect(eventsOf(state, 0, roll)).toContainEqual({ type: 'regained', seat: 0 });
    expect(marketOf(ok(apply(state, 0, roll))).shouts).toEqual([true, false]);
    const kept = market({
      coins: [20, 20],
      cells: [10, 0],
      dice: [[1, 3]],
      market: { shouts: [true, false] },
    });
    expect(eventsOf(kept, 0, roll)).not.toContainEqual({ type: 'regained', seat: 0 });
  });
});

describe('the other cells', () => {
  test('the income tax is a tenth of everything a player has, rounded up', () => {
    // 20 coins, a city of 6 and a station of 14.
    const state = market({ coins: [20, 20], owned: [[[tahu], [station]]], dice: [[1, 2]] });
    expect(eventsOf(state, 0, roll)).toContainEqual(paid(0, null, 4, 'tax'));
    const richer = market({ coins: [21, 20], owned: [[[tahu], [station]]], dice: [[1, 2]] });
    expect(eventsOf(richer, 0, roll)).toContainEqual(paid(0, null, 5, 'tax'));
  });

  test('the property tax is a coin for every property and every stage', () => {
    const state = market({
      coins: [20, 20],
      cells: [20, 0],
      owned: [[[tahu, 2], [station]]],
      dice: [[1, 5]],
    });
    expect(eventsOf(state, 0, roll)).toContainEqual(paid(0, null, 4, 'tax'));
    const nothing = market({ coins: [20, 20], cells: [20, 0], dice: [[1, 5]] });
    expect(marketOf(ok(apply(nothing, 0, roll))).coins).toEqual([20, 20]);
  });

  test('visiting the jail does nothing', () => {
    const next = ok(apply(market({ coins: [20, 20], dice: [[3, 4]] }), 0, roll));
    expect(marketOf(next)).toMatchObject({ coins: [20, 20], cells: [7, 0], jailed: [0, 0] });
  });

  test('the police sends you to jail without passing the gate, also after a double', () => {
    const state = market({ coins: [20, 20], cells: [17, 0], dice: [[2, 2]] });
    const next = ok(apply(state, 0, roll));
    expect(next.turn).toBe(1);
    expect(marketOf(next)).toMatchObject({ coins: [20, 20], cells: [7, 0], jailed: [2, 0] });
  });

  // `from` the cell in front of a deck, 3 steps away.
  const draw = (card: Surprise, setup: Partial<Setup> = {}) => {
    const from = (funds as Surprise[]).includes(card) ? 6 : 14;
    return market({ coins: [20, 20, 2], cells: [from, 0, 0], dice: [[1, 2]], card, ...setup });
  };
  const after = (state: GameState) => marketOf(ok(apply(state, 0, roll)));

  test.each([
    ['sales', [28, 20, 2]],
    ['lottery', [25, 20, 2]],
    ['fine', [14, 20, 2]],
    ['repairs', [20, 20, 2]],
    ['gate', [30, 20, 2]],
    ['group', [20, 20, 2]],
    ['capital', [20, 20, 2]],
    ['arrest', [20, 20, 2]],
    ['bonus', [30, 20, 2]],
    ['refund', [23, 20, 2]],
    ['contest', [22, 20, 2]],
    ['savings', [24, 20, 2]],
    ['hospital', [15, 20, 2]],
    ['school', [17, 20, 2]],
    ['pool', [25, 17, 0]], // who has less pays what they have
    ['shout', [20, 20, 2]],
  ] as const)('the card %s', (card, coins) => {
    expect(eventsOf(draw(card), 0, roll)).toContainEqual({ type: 'surprised', seat: 0, card });
    expect(after(draw(card)).coins).toEqual(coins);
  });

  test('repairs cost 2 coins for every stage', () => {
    const state = draw('repairs', {
      owned: [
        [
          [tahu, 3],
          [bakwan, 1],
        ],
      ],
    });
    expect(eventsOf(state, 0, roll)).toContainEqual(paid(0, null, 8, 'card'));
  });

  test('cards that move the player', () => {
    expect(after(draw('gate')).cells[0]).toBe(0);
    expect(after(draw('capital')).cells[0]).toBe(27);
    expect(after(draw('arrest'))).toMatchObject({ cells: [7, 0, 0], jailed: [2, 0, 0] });
    // What is there counts as well.
    const state = draw('group', { owned: [[], [[11]]] });
    expect(eventsOf(state, 0, roll)).toContainEqual(paid(0, 1, 4, 'rent'));
  });

  test('a card gives the shout back', () => {
    expect(after(draw('shout')).shouts).toEqual([true, false, false]);
  });

  test('the pool skips a player who left', () => {
    const state = draw('pool', { out: [false, true, false] });
    expect(after(state).coins).toEqual([22, 20, 0]);
  });
});

describe('in jail', () => {
  const jailed = (left: number, dice: [number, number], setup: Partial<Setup> = {}) =>
    market({
      coins: [20, 20],
      cells: [7, 0],
      dice: [dice],
      market: { jailed: [left, 0] },
      ...setup,
    });

  test('a double gets you out, without another roll', () => {
    const next = ok(apply(jailed(2, [2, 2]), 0, roll));
    expect(next.phase).toBe('buy');
    expect(marketOf(next)).toMatchObject({ cells: [11, 0], jailed: [0, 0] });
    expect(ok(apply(next, 0, pass)).turn).toBe(1);
  });

  test('without one the turn is over, and can still end with a building', () => {
    const next = ok(apply(jailed(2, [1, 2]), 0, roll));
    expect(next.turn).toBe(1);
    expect(marketOf(next)).toMatchObject({ cells: [7, 0], jailed: [1, 0] });
    const owner = jailed(2, [1, 2], { owned: [[[tahu], [bakwan]]] });
    expect(ok(apply(owner, 0, roll))).toMatchObject({ phase: 'closing', turn: 0 });
  });

  test('after two failed turns, 4 coins get you out with that roll', () => {
    const state = jailed(1, [1, 2]);
    expect(eventsOf(state, 0, roll)).toEqual([
      { type: 'rolledDice', seat: 0, dice: [1, 2] },
      paid(0, null, 4, 'bail'),
      { type: 'walked', seat: 0, from: 7, to: 10 },
    ]);
    expect(ok(apply(state, 0, roll)).phase).toBe('buy');
  });

  test('a player without the 4 coins sells a property, and then walks', () => {
    const state = jailed(1, [1, 2], { coins: [3, 20], owned: [[[tahu]]] });
    const short = ok(apply(state, 0, roll));
    expect(short.phase).toBe('debt');
    const next = ok(apply(short, 0, sell(tahu)));
    expect(marketOf(next)).toMatchObject({ coins: [2, 20], cells: [10, 0], jailed: [0, 0] });
  });
});

describe('a player short of coins', () => {
  const owing = (coins = 1) =>
    ok(
      apply(
        market({
          coins: [coins, 20],
          owned: [
            [[tahu, 1], [cubit]],
            [[pisang, 2], [risoles]],
          ],
          dice: [[1, 3]],
        }),
        0,
        roll,
      ),
    );

  test('sells properties for half of their value until it is enough', () => {
    const state = owing(8); // the rent is 16
    expect(state.phase).toBe('debt');
    expect(marketOf(state).debt).toEqual({ amount: 16, to: 1, reason: 'rent' });
    const once = ok(apply(state, 0, sell(tahu)));
    expect(once.phase).toBe('debt');
    expect(marketOf(once)).toMatchObject({ coins: [12, 20] });
    expect(eventsOf(once, 0, sell(cubit))).toEqual([
      { type: 'sold', seat: 0, property: cubit },
      paid(null, 0, 5, 'sale'),
      paid(0, 1, 16, 'rent'),
    ]);
    const done = ok(apply(once, 0, sell(cubit)));
    expect(done.turn).toBe(1);
    expect(marketOf(done)).toMatchObject({ coins: [1, 36], debt: null });
    expect(marketOf(done).properties[tahu]).toEqual({ owner: null, level: 0 });
  });

  test('with nothing left pays what there is, and plays on with 0 coins', () => {
    const state = owing();
    const sold = play(state, [[0, sell(tahu)]]);
    expect(eventsOf(sold, 0, sell(cubit))).toContainEqual({
      type: 'forgiven',
      seat: 0,
      amount: 6,
    });
    const done = ok(apply(sold, 0, sell(cubit)));
    expect(marketOf(done).coins).toEqual([0, 30]);
    expect(done.out).toEqual([false, false]);
  });

  test('cannot sell what they do not have', () => {
    for (const property of [pisang, bakwan, -1, 20]) {
      expect(apply(owing(), 0, sell(property))).toMatchObject(illegalAction);
    }
  });
});

describe('the end of a turn', () => {
  const closing = (setup: Partial<Setup> = {}) =>
    market({ coins: [20, 20], phase: 'closing', ...setup });

  test('builds one level on any city, and on nothing else', () => {
    const state = closing({ owned: [[[tahu], [bakwan], [station], [power]]] });
    expect(eventsOf(state, 0, build(bakwan))).toEqual([
      { type: 'built', seat: 0, property: bakwan, level: 1 },
      paid(0, null, 4, 'building'),
    ]);
    expect(ok(apply(state, 0, build(bakwan)))).toMatchObject({ phase: 'turn', turn: 1 });
    for (const other of [station, power, pukis]) {
      expect(apply(state, 0, build(other))).toMatchObject(illegalAction);
    }
  });

  test('a hotel costs more than a house, and a landmark the most', () => {
    const costs = [1, 2, 3].map((level) => buildingCost(padang, level));
    expect(costs).toEqual([12, 24, 36]);
    const levels = [0, 1, 2, 3].map((level) =>
      valueOf(marketOf(closing({ owned: [[[padang, level]]] })), padang),
    );
    expect(levels).toEqual([24, 36, 60, 96]);
  });

  test('does not build above level 3, or without the coins', () => {
    const top = closing({ owned: [[[tahu, 3], [bakwan]]] });
    expect(apply(top, 0, build(tahu))).toMatchObject(illegalAction);
    const poor = closing({ coins: [3, 20], owned: [[[tahu], [bakwan]]] });
    expect(apply(poor, 0, build(bakwan))).toMatchObject(illegalAction);
    expect(ok(apply(poor, 0, build(tahu))).turn).toBe(1);
  });

  test('can do nothing', () => {
    expect(ok(apply(closing(), 0, endTurn))).toMatchObject({ phase: 'turn', turn: 1 });
  });

  test('is skipped when there is nothing to choose', () => {
    const state = market({ coins: [20, 20], owned: [[[station]]], dice: [[3, 4]] });
    expect(ok(apply(state, 0, roll))).toMatchObject({ phase: 'turn', turn: 1 });
  });
});

describe('a swap', () => {
  const offering = (setup: Partial<Setup> = {}) =>
    market({
      coins: [20, 20, 20],
      phase: 'closing',
      owned: [[[tahu], [pukis]], [[bakwan]], [[cubit]]],
      ...setup,
    });

  test('is one property for one property, and the difference in price is paid in coins', () => {
    const state = offering();
    expect(eventsOf(state, 0, offerSwap(pukis, bakwan))).toEqual([
      { type: 'offered', from: 0, give: pukis, take: bakwan, due: -3 },
    ]);
    const asked = ok(apply(state, 0, offerSwap(pukis, bakwan)));
    expect(asked).toMatchObject({ phase: 'offer', turn: 1 });
    expect(marketOf(asked).offersLeft).toEqual([2, 3, 3]);
    expect(eventsOf(asked, 1, answerSwap(true))).toEqual([
      { type: 'answered', seat: 1, accept: true },
      paid(1, 0, 3, 'swap'),
    ]);
    const done = ok(apply(asked, 1, answerSwap(true)));
    expect([ownerOf(done, pukis), ownerOf(done, bakwan)]).toEqual([1, 0]);
    expect(marketOf(done)).toMatchObject({ coins: [23, 17, 20], offer: null });
    for (const seat of [0, 1, 2] as const) {
      expect(worthOf(marketOf(done), seat)).toBe(worthOf(marketOf(state), seat));
    }
  });

  test('the player who offers pays for a dearer property', () => {
    const done = play(offering(), [
      [0, offerSwap(tahu, cubit)],
      [2, answerSwap(true)],
    ]);
    expect(marketOf(done).coins).toEqual([15, 20, 25]);
  });

  test('ends the turn, whatever the answer and whoever gave it', () => {
    for (const accept of [true, false]) {
      const done = play(offering(), [
        [0, offerSwap(tahu, cubit)],
        [2, answerSwap(accept)],
      ]);
      expect(done).toMatchObject({ phase: 'turn', turn: 1 });
    }
  });

  test('a refusal changes nothing but the offers left', () => {
    const done = play(offering(), [
      [0, offerSwap(tahu, cubit)],
      [2, answerSwap(false)],
    ]);
    expect(marketOf(done)).toEqual({ ...marketOf(offering()), offersLeft: [2, 3, 3] });
  });

  test.each<[string, Partial<Setup>, number, number]>([
    ['a property with buildings', { owned: [[[tahu, 1], [pukis]], [[bakwan]]] }, tahu, bakwan],
    ['for a property with buildings', { owned: [[[tahu]], [[bakwan, 1]]] }, tahu, bakwan],
    ['a fourth offer', { market: { offersLeft: [0, 3, 3] } }, tahu, bakwan],
    ['a property of someone else', {}, bakwan, cubit],
    ['for a property of your own', {}, tahu, pukis],
    ['for a property of nobody', {}, tahu, padang],
    ['what you cannot pay', { coins: [4, 20, 20] }, tahu, cubit],
    ['what they cannot pay', { coins: [20, 2, 20] }, pukis, bakwan],
  ])('does not allow %s', (_, setup, give, take) => {
    expect(apply(offering(setup), 0, offerSwap(give, take))).toMatchObject(illegalAction);
  });

  test('only the owner answers', () => {
    const asked = ok(apply(offering(), 0, offerSwap(tahu, cubit)));
    for (const seat of [0, 1] as const) {
      expect(apply(asked, seat, answerSwap(true))).toMatchObject({ ok: false });
    }
  });
});

describe('the end of the match', () => {
  const last = (setup: Partial<Setup>) =>
    market({ coins: [20, 20], phase: 'closing', turn: 1, lap: 15, ...setup });

  test('a lap is over when everyone had a turn', () => {
    expect(marketOf(ok(apply(last({ lap: 3 }), 1, endTurn))).lap).toBe(4);
    expect(marketOf(ok(apply(last({ lap: 3, turn: 0 }), 0, endTurn))).lap).toBe(3);
  });

  test('comes after the last turn of the last lap', () => {
    expect(ok(apply(last({ turn: 0 }), 0, endTurn)).phase).toBe('turn');
    expect(ok(apply(last({}), 1, endTurn)).phase).toBe('matchOver');
    const short = last({ lap: 10, rules: { laps: 10 } });
    expect(ok(apply(short, 1, endTurn)).phase).toBe('matchOver');
  });

  test('coins and the value of properties count', () => {
    // 20 coins against 10 and a city of 6 with a house for 3 and a hotel for 6.
    const over = ok(apply(last({ coins: [20, 10], owned: [[], [[tahu, 2]]] }), 1, endTurn));
    expect(over.winner).toBe(1);
    expect(rankingOf(over)).toEqual([
      { seat: 1, place: 1, pointsLeft: -25 },
      { seat: 0, place: 2, pointsLeft: -20 },
    ]);
  });

  test('a tie goes to more coins, and then to who went later', () => {
    const coins = last({ coins: [20, 14], owned: [[], [[tahu]]] });
    expect(ok(apply(coins, 1, endTurn)).winner).toBe(0);
    expect(ok(apply(last({}), 1, endTurn)).winner).toBe(1);
    const started = last({ turn: 0, market: { seats: [1, 0] } });
    expect(ok(apply(started, 0, endTurn)).winner).toBe(0);
  });
});

describe('out of time', () => {
  test('the whole turn is played: roll, buy nothing, pass the turn', () => {
    const state = market({ coins: [20, 20], dice: [[1, 3]] });
    const next = ok(apply(state, 0, timeout));
    expect(next).toMatchObject({ phase: 'turn', turn: 1, timeouts: [1, 0] });
    expect(marketOf(next)).toMatchObject({ coins: [20, 20], cells: [4, 0] });
  });

  test('rent is paid in full, from the properties with the lowest rent', () => {
    const state = market({
      coins: [1, 20],
      owned: [
        [[tahu], [padang]],
        [[pisang, 1], [risoles]],
      ],
      dice: [[1, 3]],
      market: { shouts: [true, true] },
    });
    const next = ok(apply(state, 0, timeout));
    // 1 coin and 3 for the cheap property are not enough for 8, so the other goes too.
    expect(marketOf(next)).toMatchObject({ coins: [8, 28], shouts: [true, true] });
    expect(ownerOf(next, padang)).toBeNull();
  });

  test.each(['buy', 'rent', 'closing'] as const)('in %s', (phase) => {
    const state = market({
      coins: [20, 20],
      cells: [4, 0],
      owned: phase === 'rent' ? [[], [[pisang]]] : [],
      phase,
    });
    expect(ok(apply(state, 0, timeout))).toMatchObject({ phase: 'turn', turn: 1 });
  });

  test('an offer without an answer is refused, and not held against anyone', () => {
    const asked = play(
      market({ coins: [20, 20], phase: 'closing', owned: [[[tahu]], [[bakwan]]] }),
      [[0, offerSwap(tahu, bakwan)]],
    );
    const next = ok(apply(asked, 1, timeout));
    expect(next).toMatchObject({ phase: 'turn', turn: 1, timeouts: [0, 0] });
    expect(ownerOf(next, tahu)).toBe(0);
  });
});

describe('a player who leaves', () => {
  const three = (setup: Partial<Setup> = {}) => market({ coins: [20, 20, 20], ...setup });

  test('gives the properties back to the market, without buildings', () => {
    const state = three({ owned: [[], [[tahu, 2], [bakwan]]] });
    const next = ok(apply(state, 1, forfeit));
    expect(next).toMatchObject({ phase: 'turn', turn: 0, out: [false, true, false] });
    expect(marketOf(next).properties[tahu]).toEqual({ owner: null, level: 0 });
    expect(marketOf(next).coins[0]).toBe(20);
  });

  test('leaves the match to the last one', () => {
    const state = market({ coins: [5, 90], owned: [[], [[padang]]] });
    expect(ok(apply(state, 1, forfeit))).toMatchObject({ phase: 'matchOver', winner: 0 });
  });

  test.each(['turn', 'buy', 'closing'] as const)('on their turn, in %s', (phase) => {
    const next = ok(apply(three({ phase, cells: [12, 0, 0] }), 0, forfeit));
    expect(next).toMatchObject({ phase: 'turn', turn: 1 });
  });

  test('last in the last lap ends the match', () => {
    const next = ok(apply(three({ turn: 2, lap: 15 }), 2, forfeit));
    expect(next).toMatchObject({ phase: 'matchOver', pausedFrom: null });
  });

  const renting = (phase: 'rent' | 'debt', coins: number) =>
    three({
      phase,
      coins: [coins, 20, 20],
      cells: [4, 0, 0],
      owned: [
        [[tahu], [padang]],
        [[pisang, 2], [risoles]],
      ],
      market: {
        shouts: [true, true, true],
        ...(phase === 'debt' && { debt: { amount: 16, to: 1, reason: 'rent' } }),
      },
    });

  test.each(['rent', 'debt'] as const)('pays the rent first, in %s', (phase) => {
    const state = renting(phase, 8);
    // 8 coins, 3 for one property and 12 for the other, which has the highest rent and goes last.
    const events = eventsOf(state, 0, forfeit);
    expect(events).toContainEqual(paid(0, 1, 16, 'rent'));
    expect(events.at(-1)).toEqual({ type: 'removed', seat: 0 });
    const next = ok(apply(state, 0, forfeit));
    expect(next).toMatchObject({ phase: 'turn', turn: 1 });
    expect(marketOf(next)).toMatchObject({ debt: null });
    expect(marketOf(next).coins[1]).toBe(36);
  });

  test.each(['rent', 'debt'] as const)('is no longer owed the rent, in %s', (phase) => {
    const next = ok(apply(renting(phase, 20), 1, forfeit));
    expect(marketOf(next)).toMatchObject({ debt: null });
    expect(marketOf(next).coins[0]).toBe(20);
    // Before the choice the property is for sale again; after it only the end of the turn is left.
    const after = { rent: { turn: 0, phase: 'buy' }, debt: { turn: 0, phase: 'closing' } }[phase];
    expect(next).toMatchObject(after);
  });

  test('takes an offer along, from both sides', () => {
    const asked = play(three({ phase: 'closing', owned: [[[tahu]], [], [[bakwan]]] }), [
      [0, offerSwap(tahu, bakwan)],
    ]);
    for (const seat of [0, 2] as const) {
      const next = ok(apply(asked, seat, forfeit));
      expect(next).toMatchObject({ phase: 'turn', turn: 1 });
      expect(marketOf(next).offer).toBeNull();
    }
    expect(ok(apply(asked, 1, forfeit))).toMatchObject({ phase: 'offer', turn: 2 });
  });

  test.each(['rent', 'debt'] as const)('during a pause in %s: play goes on after it', (phase) => {
    const paused = ok(apply(renting(phase, 8), 0, { type: 'pause' }));
    for (const seat of [0, 1] as const) {
      const left = ok(apply(paused, seat, forfeit));
      expect(left.phase).toBe('paused');
      const resumed = ok(apply(left, 0, { type: 'resume' }));
      const moves = marketMoves(marketOf(resumed), resumed.phase, resumed.turn);
      expect(moves.length).toBeGreaterThan(0);
      expect(resumed.out[resumed.turn]).toBe(false);
    }
  });
});

describe('every phase with every action', () => {
  const owned: Setup['owned'] = [
    [[tahu], [bakwan], [bakso]],
    [[pisang], [soto]],
  ];
  const at = (phase: Phase, cell: number, extra: Partial<Market> = {}) =>
    market({
      coins: [30, 30, 30],
      phase,
      owned,
      cells: [cell, 0, 0],
      turn: phase === 'offer' ? 1 : 0,
      market: { shouts: [true, true, true], ...extra },
    });
  const states: [Phase, GameState, Action['type'][]][] = [
    ['turn', at('turn', 0), ['roll']],
    ['buy', at('buy', 8), ['buy', 'pass']],
    ['rent', at('rent', 4), ['payRent']],
    ['debt', at('debt', 4, { debt: { amount: 99, to: 1, reason: 'rent' } }), ['sell']],
    ['closing', at('closing', 0), ['build', 'offerSwap', 'endTurn']],
    [
      'offer',
      at('offer', 0, { offer: { from: 0, give: tahu, take: pisang, due: 2 } }),
      ['answerSwap'],
    ],
    ['paused', { ...at('paused', 0), pausedFrom: 'turn' }, []],
    ['matchOver', at('matchOver', 0), []],
  ];
  const actions: Action[] = [
    roll,
    buy,
    pass,
    payRent(true),
    sell(tahu),
    build(tahu),
    offerSwap(tahu, pisang),
    answerSwap(true),
    endTurn,
    { type: 'draw' },
    { type: 'move', pawn: 0 },
    { type: 'makeOne' },
    { type: 'catch' },
  ];

  test.each(states)('%s', (_, state, legal) => {
    const before = JSON.stringify(state);
    for (const action of actions) {
      const result = apply(state, state.turn, action);
      if (legal.includes(action.type)) expect(result.ok, action.type).toBe(true);
      else expect(result, action.type).toMatchObject(illegalAction);
      // Nobody else can act in this turn, and an old rev is refused.
      expect(apply(state, 2, action).ok, `${action.type} out of turn`).toBe(false);
      expect(apply(state, state.turn, { ...action, rev: 0 } as Action).ok).toBe(
        action.type === 'catch' && legal.includes('catch'),
      );
    }
    expect(JSON.stringify(state)).toBe(before);
  });
});

test('the market is open to everyone, the random numbers to nobody', () => {
  const state = market({ coins: [20, 20], owned: [[[tahu]], [[sate]]] });
  for (const view of [viewFor(state, 0), viewFor(state, 1), spectatorView(state)]) {
    expect(view.market).toEqual(state.market);
    expect(view).not.toHaveProperty('rngState');
  }
});

const sumFor = (events: GameEvent[], seat: Seat) =>
  events.reduce((sum, event) => {
    if (event.type !== 'paid') return sum;
    return sum + (event.to === seat ? event.amount : 0) - (event.from === seat ? event.amount : 0);
  }, 0);

test('10,000 random matches: coins add up, nobody can give anything away, and the last lap is the end', async () => {
  await fc.assert(
    fc.property(
      rulesArbitrary,
      rngArbitrary,
      fc.nat(),
      fc.integer({ min: 2, max: 4 }),
      (rules, rngState, seed, players) => {
        const play = { ...rules, game: 'juragan', match: 'one', duration: 0 } as const;
        runMatch(
          play,
          rngState,
          seed,
          ({ before, state, events, seat, action }) => {
            const now = marketOf(state);
            if (!before.market) return;
            const was = before.market;
            checkTable(state, now);
            const payments = events.filter(({ type }) => type === 'paid').length;
            check(now.ledger.length === was.ledger.length + payments, 'a payment off the books');
            // Rent is owed, and a card is luck. Nothing else may help a rival.
            const byLuck = ['roll', 'timeout', 'payRent'].includes(action.type);
            const drew = events.some(({ type }) => type === 'surprised');
            now.seats.forEach((other) => {
              const change = (now.coins[other] ?? 0) - (was.coins[other] ?? 0);
              check(change === sumFor(events, other), 'coins without an event');
              if (other === seat || byLuck || drew) return;
              // Selling pays what is owed, and so does leaving.
              const pays = action.type === 'sell' || action.type === 'forfeit';
              const rent = pays ? sumFor(events, other) : 0;
              const gain = worthOf(now, other) - worthOf(was, other);
              check(gain <= rent, `${action.type} makes a rival ${gain} richer`);
            });
            // The third timeout in a row also counts as leaving.
            const left =
              action.type === 'forfeit' ||
              (action.type === 'timeout' && before.timeouts[seat] === 2);
            if (state.phase === 'matchOver' && !left) {
              check(now.lap === play.laps, `over in lap ${now.lap}`);
            }
          },
          players,
        );
      },
    ),
    { numRuns: 10_000 },
  );
}, 120_000);

function checkTable({ phase, pausedFrom, out }: GameState, now: Market): void {
  check(
    now.coins.every((coins) => Number.isInteger(coins) && coins >= 0),
    'less than no coins',
  );
  check(
    now.cells.every((cell) => cell >= 0 && cell < 28),
    'off the board',
  );
  check(
    now.properties.every(({ owner }) => owner === null || !out[owner]),
    'a property of nobody',
  );
  check(
    now.properties.every(({ level }) => level >= 0 && level <= 3),
    'a wrong level',
  );
  check(
    now.offersLeft.every((left) => left >= 0),
    'too many offers',
  );
  const waiting = pausedFrom ?? phase;
  check((now.debt !== null) === (waiting === 'debt'), `debt in phase ${waiting}`);
  check((now.offer !== null) === (waiting === 'offer'), `offer in phase ${waiting}`);
}
