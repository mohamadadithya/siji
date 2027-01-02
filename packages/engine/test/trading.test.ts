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
  propertiesOf,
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
const airport = 18;
const terminal = 19;
const power = 20;
const water = 21;

const deckOf = (card: Surprise): Surprise[] =>
  (funds as Surprise[]).includes(card) ? funds : chances;

// Random numbers that make the next roll these dice, and then draw this card.
function rngFor(dice: [number, number][], card?: Surprise): number[] {
  const wanted = dice.flat().map((die) => [6, die - 1] as const);
  const draws = card ? [...wanted, [12, deckOf(card).indexOf(card)] as const] : wanted;
  for (let seed = 1; seed < 1_000_000; seed++) {
    // Small seeds look alike, see warmUp in the engine.
    const start = [1, 2, 3, 4].map((salt) => Math.imul(seed, 2654435761 * salt) >>> 0);
    const rngState = [...start];
    if (draws.every(([n, value]) => randomInt(rngState, n) === value)) return start;
  }
  throw new Error('No seed rolls these dice');
}

const unowned = { owner: null, level: 0, pawned: false };
type Setup = {
  coins: number[];
  cells?: number[];
  // Who has which properties, as [property], [property, level] or [property, level, pawned].
  owned?: [property: number, level?: number, pawned?: boolean][][];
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
  const places: Market['properties'] = properties.map(() => unowned);
  owned.forEach((own, seat) => {
    for (const [property, level = 0, pawned = false] of own)
      places[property] = { owner: seat as Seat, level, pawned };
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
      loans: coins.map(() => 0),
      properties: places,
      shouts: coins.map(() => false),
      jailed: coins.map(() => 0),
      offersLeft: coins.map(() => 3),
      fallen: [],
      ledger: [],
      dice: null,
      doubles: 0,
      card: null,
      borrowed: false,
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
const borrow: Action = { type: 'borrow' };
const repay: Action = { type: 'repay' };
const pawn = (property: number): Action => ({ type: 'pawn', property });
const redeem = (property: number): Action => ({ type: 'redeem', property });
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
    [1, 'sumatra', 6, 3, 56],
    [2, 'sumatra', 7, 4, 56],
    [5, 'sumatra', 8, 4, 56],
    [7, 'sumatra', 9, 5, 56],
    [9, 'borneo', 10, 5, 84],
    [11, 'borneo', 11, 6, 84],
    [14, 'borneo', 12, 6, 84],
    [15, 'borneo', 13, 7, 84],
    [17, 'east', 14, 7, 112],
    [18, 'east', 15, 8, 112],
    [21, 'east', 16, 8, 112],
    [23, 'east', 17, 9, 112],
    [25, 'java', 18, 9, 140],
    [27, 'java', 20, 10, 140],
    [29, 'java', 22, 11, 168],
    [31, 'java', 24, 12, 168],
  ])('the city on cell %i: %s, costs %i, %i a house, rent up to %i', (...row) => {
    const [cell, group, price, cost, highest] = row;
    const city = propertyAt(cell);
    expect(properties[city]).toMatchObject({ cell, group, price });
    expect(isCity(city)).toBe(true);
    expect(buildingCost(city, 1)).toBe(cost);
    expect(rentFor(city, 4, 3)).toBe(highest);
  });

  test('the other cells', () => {
    const special = Array.from({ length: 32 }, (_, cell) => cell)
      .filter((cell) => !isCity(propertyAt(cell)))
      .map((cell) => `${cell} ${groupOf(propertyAt(cell)) ?? cellKind(cell)}`);
    expect(special).toEqual([
      '0 gate',
      '3 incomeTax',
      '4 transport',
      '6 chance',
      '8 jail',
      '10 fund',
      '12 transport',
      '13 utility',
      '16 rest',
      '19 fund',
      '20 transport',
      '22 chance',
      '24 police',
      '26 utility',
      '28 transport',
      '30 propertyTax',
    ]);
  });

  test('the rent of a city grows with the cities in its color and with its level', () => {
    const one = marketOf(market({ coins: [0, 0], owned: [[[tahu]]] }));
    expect(rentOf(one, tahu)).toBe(2);
    const more = marketOf(market({ coins: [0, 0], owned: [[[tahu, 2], [bakwan], [pukis]]] }));
    expect([tahu, bakwan, pukis, cubit].map((city) => rentOf(more, city))).toEqual([16, 4, 3, 0]);
    expect([0, 1, 2, 3].map((level) => rentFor(tahu, 1, level))).toEqual([2, 4, 8, 14]);
  });

  test('transport costs more with every one of the four, and utilities count the dice', () => {
    const rents = (owned: [number][], dice: [number, number] | null = null) => {
      const now = marketOf(market({ coins: [0, 0], owned: [owned], market: { dice } }));
      return owned.map(([property]) => rentOf(now, property));
    };
    expect(rents([[station]])).toEqual([6]);
    expect(rents([[station], [harbor]])).toEqual([12, 12]);
    expect(rents([[station], [harbor], [airport], [terminal]])).toEqual([24, 24, 24, 24]);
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

  test('everyone gets two certificates, and going later brings more coins', () => {
    for (const players of [2, 3, 4]) {
      const state = ok(start(players));
      const opened = marketOf(state);
      const { seats } = opened;
      expect(seats[0]).toBe(state.turn);
      expect(opened).toMatchObject({
        lap: 1,
        cells: Array(players).fill(0),
        shouts: Array(players).fill(true),
        offersLeft: Array(players).fill(3),
        loans: Array(players).fill(0),
        fallen: [],
        ledger: [],
        dice: null,
      });
      expect(seats.map((seat) => opened.coins[seat])).toEqual(
        [100, 106, 112, 118].slice(0, players),
      );
      for (const seat of seats) expect(propertiesOf(opened, seat)).toHaveLength(2);
      const held = opened.properties.filter(({ owner }) => owner !== null);
      expect(held.every(({ level, pawned }) => level === 0 && !pawned)).toBe(true);
      expect(state).toMatchObject({ phase: 'turn', drawPile: [], discard: [] });
    }
  });

  test('the certificates are a matter of luck', () => {
    const handed = Array.from({ length: 300 }, (_, seed) => {
      const rngState = [1, 2, 3, 4].map((salt) => Math.imul(seed + 1, 2654435761 * salt) >>> 0);
      const rules = { ...defaultRules, game: 'juragan' } as const;
      const state = ok(apply(createGame(rules, rngState, 2), 0, { type: 'nextRound' }));
      return propertiesOf(marketOf(state), 0);
    });
    expect(new Set(handed.flat()).size).toBe(properties.length);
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
    const state = market({ coins: [20, 20], dice: [[1, 4]] });
    expect(eventsOf(state, 0, roll)).toEqual([
      { type: 'rolledDice', seat: 0, dice: [1, 4] },
      { type: 'walked', seat: 0, from: 0, to: 5 },
    ]);
    const next = ok(apply(state, 0, roll));
    expect(next).toMatchObject({ phase: 'buy', turn: 0 });
    expect(marketOf(next)).toMatchObject({ cells: [5, 0], dice: [1, 4] });
  });

  test('passing the gate or stopping there brings 15 coins', () => {
    const passing = market({ coins: [0, 20], cells: [29, 0], dice: [[1, 4]] });
    expect(eventsOf(passing, 0, roll)).toContainEqual(paid(null, 0, 15, 'gate'));
    const stopping = market({ coins: [0, 20], cells: [29, 0], dice: [[1, 2]] });
    expect(marketOf(ok(apply(stopping, 0, roll)))).toMatchObject({
      coins: [15, 20],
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
    expect(ownerOf(bought, terminal)).toBe(0);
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
      cells: [8, 0],
      jailed: [2, 0],
      coins: [20, 20],
      doubles: 0,
      dice: null,
    });
  });
});

describe('a property', () => {
  test('is for sale at its price, and can be passed up', () => {
    const state = market({ coins: [20, 20], dice: [[1, 4]] });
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

  test('that costs too much, also with the bank, is not offered', () => {
    const state = market({ coins: [7, 20], dice: [[1, 4]], market: { loans: [20, 0] } });
    expect(ok(apply(state, 0, roll))).toMatchObject({ phase: 'turn', turn: 1 });
  });

  test('of your own costs nothing', () => {
    const state = market({ coins: [7, 20], owned: [[[pisang]]], dice: [[1, 4]] });
    expect(marketOf(ok(apply(state, 0, roll))).coins).toEqual([7, 20]);
  });

  test('of a rival takes the rent by itself', () => {
    const state = market({ coins: [20, 20], owned: [[], [[pisang, 1], [tahu]]], dice: [[1, 4]] });
    expect(eventsOf(state, 0, roll)).toContainEqual(paid(0, 1, 8, 'rent'));
    expect(marketOf(ok(apply(state, 0, roll))).coins).toEqual([12, 28]);
  });

  test('of a player in jail still earns rent', () => {
    const state = market({
      coins: [20, 20],
      owned: [[], [[pisang]]],
      dice: [[1, 4]],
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
          dice: [[1, 4]],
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
    const state = market({ coins: [20, 20], cells: [11, 0], dice: [[1, 4]] });
    expect(eventsOf(state, 0, roll)).toContainEqual({ type: 'regained', seat: 0 });
    expect(marketOf(ok(apply(state, 0, roll))).shouts).toEqual([true, false]);
    const kept = market({
      coins: [20, 20],
      cells: [11, 0],
      dice: [[1, 4]],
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
      cells: [24, 0],
      owned: [[[tahu, 2], [station]]],
      dice: [[1, 5]],
    });
    expect(eventsOf(state, 0, roll)).toContainEqual(paid(0, null, 4, 'tax'));
    const nothing = market({ coins: [20, 20], cells: [24, 0], dice: [[1, 5]] });
    expect(marketOf(ok(apply(nothing, 0, roll))).coins).toEqual([20, 20]);
  });

  test('visiting the jail does nothing', () => {
    const next = ok(apply(market({ coins: [20, 20], dice: [[3, 5]] }), 0, roll));
    expect(marketOf(next)).toMatchObject({ coins: [20, 20], cells: [8, 0], jailed: [0, 0] });
  });

  test('the police sends you to jail without passing the gate, also after a double', () => {
    const state = market({ coins: [20, 20], cells: [20, 0], dice: [[2, 2]] });
    const next = ok(apply(state, 0, roll));
    expect(next.turn).toBe(1);
    expect(marketOf(next)).toMatchObject({ coins: [20, 20], cells: [8, 0], jailed: [2, 0] });
  });

  // `from` the cell in front of a deck, 3 steps away.
  const draw = (card: Surprise, setup: Partial<Setup> = {}) => {
    const from = (funds as Surprise[]).includes(card) ? 7 : 19;
    return market({ coins: [20, 20, 2], cells: [from, 0, 0], dice: [[1, 2]], card, ...setup });
  };
  const after = (state: GameState) => marketOf(ok(apply(state, 0, roll)));

  test.each([
    ['sales', [28, 20, 2]],
    ['viral', [26, 20, 2]],
    ['harvest', [25, 20, 2]],
    ['fine', [14, 20, 2]],
    ['patrol', [17, 20, 2]],
    ['flood', [20, 20, 2]],
    ['repairs', [20, 20, 2]],
    ['gate', [35, 20, 2]],
    ['group', [20, 20, 2]],
    ['capital', [20, 20, 2]],
    ['ferry', [35, 20, 2]],
    ['arrest', [20, 20, 2]],
    ['bonus', [30, 20, 2]],
    ['refund', [23, 20, 2]],
    ['contest', [22, 20, 2]],
    ['savings', [24, 20, 2]],
    ['bazaar', [26, 20, 2]],
    ['wedding', [18, 20, 2]],
    ['hospital', [15, 20, 2]],
    ['school', [17, 20, 2]],
    ['donation', [16, 20, 2]],
    ['pool', [25, 17, 0]], // who has less pays what they have
    ['helpers', [20, 20, 2]],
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

  test('the flood costs a coin for every property', () => {
    const state = draw('flood', { owned: [[[tahu, 3], [station]]] });
    expect(eventsOf(state, 0, roll)).toContainEqual(paid(0, null, 2, 'card'));
  });

  test('the neighbors build the cheapest next stage for nothing', () => {
    const owned: Setup['owned'] = [[[tahu, 1], [bakwan], [station], [pisang, 0, true]]];
    const state = draw('helpers', { owned });
    expect(eventsOf(state, 0, roll)).toContainEqual({
      type: 'built',
      seat: 0,
      property: bakwan,
      level: 1,
    });
    expect(after(state).coins).toEqual([20, 20, 2]);
    const done = draw('helpers', { owned: [[[tahu, 3], [station]]] });
    expect(after(done).properties[tahu]).toMatchObject({ level: 3 });
  });

  test('cards that move the player', () => {
    expect(after(draw('gate')).cells[0]).toBe(0);
    expect(after(draw('capital')).cells[0]).toBe(31);
    expect(after(draw('ferry')).cells[0]).toBe(12);
    expect(after(draw('arrest'))).toMatchObject({ cells: [8, 0, 0], jailed: [2, 0, 0] });
    // What is there counts as well.
    const state = draw('group', { owned: [[], [[bakso]]] });
    expect(eventsOf(state, 0, roll)).toContainEqual(paid(0, 1, 5, 'rent'));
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
      cells: [8, 0],
      dice: [dice],
      market: { jailed: [left, 0] },
      ...setup,
    });

  test('a double gets you out, without another roll', () => {
    const next = ok(apply(jailed(2, [2, 2]), 0, roll));
    expect(next.phase).toBe('buy');
    expect(marketOf(next)).toMatchObject({ cells: [12, 0], jailed: [0, 0] });
    expect(ok(apply(next, 0, pass)).turn).toBe(1);
  });

  test('without one the turn is over, and can still end with a building', () => {
    const next = ok(apply(jailed(2, [1, 2]), 0, roll));
    expect(next.turn).toBe(1);
    expect(marketOf(next)).toMatchObject({ cells: [8, 0], jailed: [1, 0] });
    const owner = jailed(2, [1, 2], { owned: [[[tahu], [bakwan]]] });
    expect(ok(apply(owner, 0, roll))).toMatchObject({ phase: 'closing', turn: 0 });
  });

  test('after two failed turns, 4 coins get you out with that roll', () => {
    const state = jailed(1, [1, 2]);
    expect(eventsOf(state, 0, roll)).toEqual([
      { type: 'rolledDice', seat: 0, dice: [1, 2] },
      paid(0, null, 4, 'bail'),
      { type: 'walked', seat: 0, from: 8, to: 11 },
    ]);
    expect(ok(apply(state, 0, roll)).phase).toBe('buy');
  });

  test('a player without the 4 coins goes to the bank, and then walks', () => {
    const state = jailed(1, [1, 2], { coins: [3, 20], owned: [[[tahu]]] });
    const short = ok(apply(state, 0, roll));
    expect(short.phase).toBe('debt');
    const next = ok(apply(short, 0, pawn(tahu)));
    expect(marketOf(next)).toMatchObject({ coins: [2, 20], cells: [11, 0], jailed: [0, 0] });
  });
});

describe('a player short of coins', () => {
  const owing = (setup: Partial<Setup> = {}) =>
    ok(
      apply(
        market({
          coins: [8, 20],
          owned: [
            [[tahu, 1], [cubit]],
            [[pisang, 2], [risoles]],
          ],
          dice: [[1, 4]],
          ...setup,
        }),
        0,
        roll,
      ),
    );
  const full = { market: { loans: [20, 0] } };

  test('pawns properties for half of their value until it is enough', () => {
    const state = owing(); // the rent is 16
    expect(state.phase).toBe('debt');
    expect(marketOf(state).debt).toEqual({ amount: 16, to: 1, reason: 'rent' });
    const once = ok(apply(state, 0, pawn(tahu)));
    expect(once.phase).toBe('debt');
    expect(marketOf(once)).toMatchObject({ coins: [12, 20] });
    expect(eventsOf(once, 0, pawn(cubit))).toEqual([
      { type: 'pawned', seat: 0, property: cubit },
      paid(null, 0, 5, 'pawn'),
      paid(0, 1, 16, 'rent'),
    ]);
    const done = ok(apply(once, 0, pawn(cubit)));
    expect(done.turn).toBe(1);
    expect(marketOf(done)).toMatchObject({ coins: [1, 36], debt: null });
    expect(marketOf(done).properties[tahu]).toEqual({ owner: 0, level: 1, pawned: true });
  });

  test('may borrow instead', () => {
    expect(eventsOf(owing(), 0, borrow)).toEqual([
      paid(null, 0, 10, 'loan'),
      paid(0, 1, 16, 'rent'),
    ]);
    const done = ok(apply(owing(), 0, borrow));
    expect(marketOf(done)).toMatchObject({ coins: [2, 36], loans: [10, 0] });
  });

  // The last coins go to the owner, and with them everything else.
  const broke = (setup: Partial<Setup> = {}) =>
    play(owing({ coins: [1, 20], ...full, ...setup }), [[0, pawn(tahu)]]);

  test('is bankrupt once the bank lends no more, and whoever is owed takes over everything', () => {
    const state = broke({ coins: [1, 20, 20], market: { loans: [20, 0, 0] }, lap: 4 });
    const events = eventsOf(state, 0, pawn(cubit));
    expect(events).toContainEqual({ type: 'bankrupt', seat: 0, to: 1, amount: 6 });
    const done = ok(apply(state, 0, pawn(cubit)));
    expect(done).toMatchObject({ phase: 'turn', turn: 1, out: [true, false, false] });
    const after = marketOf(done);
    expect(after).toMatchObject({ coins: [0, 30, 20], loans: [0, 0, 0] });
    expect(after.fallen).toEqual([{ seat: 0, left: false }]);
    // With the house, and still pawned.
    expect(after.properties[tahu]).toEqual({ owner: 1, level: 1, pawned: true });
    expect(after.properties[cubit]).toEqual({ owner: 1, level: 0, pawned: true });
  });

  test('leaves the match to the last one', () => {
    const done = ok(apply(broke(), 0, pawn(cubit)));
    expect(done).toMatchObject({ phase: 'matchOver', winner: 1, out: [true, false] });
    expect(rankingOf(done).map(({ seat, place }) => [seat, place])).toEqual([
      [1, 1],
      [0, 2],
    ]);
  });

  test('owing the bank, everything is for sale again', () => {
    const state = market({
      coins: [1, 20, 20],
      cells: [28, 0, 0],
      owned: [[[tahu, 1, true]]],
      dice: [[1, 1]],
      market: { loans: [20, 0, 0] },
    });
    const done = ok(apply(state, 0, roll));
    // The double does not bring another roll.
    expect(done).toMatchObject({ phase: 'turn', turn: 1, out: [true, false, false] });
    expect(marketOf(done).properties[tahu]).toEqual(unowned);
  });

  test('bankrupt for the way out of jail, does not walk', () => {
    const state = market({
      coins: [3, 20, 20],
      cells: [8, 0, 0],
      dice: [[1, 2]],
      market: { jailed: [1, 0, 0], loans: [20, 0, 0] },
    });
    const events = eventsOf(state, 0, roll);
    expect(events.map(({ type }) => type)).toEqual(['rolledDice', 'paid', 'bankrupt']);
    expect(ok(apply(state, 0, roll))).toMatchObject({ phase: 'turn', turn: 1 });
  });

  test('is in again in the next match', () => {
    const over = ok(apply(broke(), 0, pawn(cubit)));
    const next = ok(apply(over, 1, { type: 'nextRound' }));
    expect(next.out).toEqual([false, false]);
    expect(marketOf(next)).toMatchObject({ fallen: [], lap: 1 });
    expect([...marketOf(next).coins].sort()).toEqual([100, 106]);
  });

  test('without any property has to borrow before anything is dropped', () => {
    const state = owing({ coins: [1, 20], owned: [[], [[pisang, 2]]] });
    expect(marketMoves(marketOf(state), 'debt', 0)).toEqual([borrow]);
    expect(marketOf(ok(apply(state, 0, borrow)))).toMatchObject({
      coins: [3, 28],
      loans: [10, 0],
    });
  });

  test('cannot pawn what they do not have, or twice, or borrow above the limit', () => {
    for (const property of [pisang, bakwan, -1, 22]) {
      expect(apply(owing(), 0, pawn(property))).toMatchObject(illegalAction);
    }
    const once = ok(apply(owing(), 0, pawn(tahu)));
    expect(apply(once, 0, pawn(tahu))).toMatchObject(illegalAction);
    expect(apply(owing(full), 0, borrow)).toMatchObject(illegalAction);
  });
});

describe('the bank', () => {
  test('is open before the roll, and the roll still has to come', () => {
    const state = market({ coins: [5, 5], owned: [[[padang, 1]]] });
    const next = play(state, [
      [0, borrow],
      [0, pawn(padang)],
    ]);
    expect(next).toMatchObject({ phase: 'turn', turn: 0 });
    expect(marketOf(next)).toMatchObject({ coins: [33, 5], loans: [10, 0] });
  });

  test('a pawned property costs a tenth more to get back', () => {
    const state = market({ coins: [20, 20], owned: [[[padang, 1, true]]] });
    expect(eventsOf(state, 0, redeem(padang))).toEqual([
      { type: 'redeemed', seat: 0, property: padang },
      paid(0, null, 20, 'redemption'),
    ]);
    const poor = market({ coins: [19, 20], owned: [[[padang, 1, true]]] });
    expect(apply(poor, 0, redeem(padang))).toMatchObject(illegalAction);
  });

  test('a pawned property earns no rent, and is not built on or swapped', () => {
    const owned: Setup['owned'] = [[[bakwan]], [[pisang, 2, true], [tahu]]];
    const visited = ok(apply(market({ coins: [20, 20], owned, dice: [[1, 4]] }), 0, roll));
    expect(marketOf(visited).coins).toEqual([20, 20]);
    // It still counts for the others in its color.
    expect(rentOf(marketOf(visited), tahu)).toBe(4);
    const closing = market({
      coins: [20, 20],
      phase: 'closing',
      owned: [[[bakwan, 0, true], [pukis]], [[tahu, 0, true]]],
    });
    for (const action of [build(bakwan), offerSwap(bakwan, tahu), offerSwap(pukis, tahu)]) {
      expect(apply(closing, 0, action)).toMatchObject(illegalAction);
    }
  });

  test.each([
    [20, 5, 2, 15],
    [10, 5, 1, 5],
    [5, 5, 1, 0],
  ])('at the gate a loan of %i costs %i and %i interest', (loan, repayment, interest, left) => {
    const state = market({
      coins: [0, 20],
      cells: [29, 0],
      dice: [[1, 2]],
      market: { loans: [loan, 0] },
    });
    expect(eventsOf(state, 0, roll).slice(2)).toEqual([
      paid(null, 0, 15, 'gate'),
      paid(0, null, interest, 'interest'),
      paid(0, null, repayment, 'repayment'),
    ]);
    expect(marketOf(ok(apply(state, 0, roll)))).toMatchObject({
      coins: [15 - repayment - interest, 20],
      loans: [left, 0],
    });
  });

  test('a loan can be paid off at once, but not in the turn it was taken', () => {
    const state = market({ coins: [20, 20] });
    const borrowed = ok(apply(state, 0, borrow));
    expect(apply(borrowed, 0, repay)).toMatchObject(illegalAction);
    const later = market({ coins: [20, 20], market: { loans: [15, 0] } });
    expect(marketOf(ok(apply(later, 0, repay)))).toMatchObject({ coins: [5, 20], loans: [0, 0] });
    const poor = market({ coins: [14, 20], market: { loans: [15, 0] } });
    expect(apply(poor, 0, repay)).toMatchObject(illegalAction);
  });

  test('lends for a property that costs too much', () => {
    const landed = ok(apply(market({ coins: [3, 20], dice: [[1, 4]] }), 0, roll));
    expect(landed.phase).toBe('buy');
    expect(apply(landed, 0, buy)).toMatchObject(illegalAction);
    const bought = play(landed, [
      [0, borrow],
      [0, buy],
    ]);
    expect(ownerOf(bought, pisang)).toBe(0);
    expect(marketOf(bought).coins[0]).toBe(5);
  });

  test('what is owed counts against the worth, and the income tax never pays out', () => {
    const state = market({
      coins: [3, 20],
      owned: [[[padang, 1, true]]],
      market: { loans: [20, 0] },
      dice: [[1, 2]],
    });
    // 3 coins and a property of 36, with 20 to get it back and a loan of 20.
    expect(worthOf(marketOf(state), 0)).toBe(-1);
    expect(eventsOf(state, 0, roll).filter(({ type }) => type === 'paid')).toEqual([]);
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
    const state = market({ coins: [20, 20], owned: [[[station]]], dice: [[3, 5]] });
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

describe('the laps', () => {
  const closing = (setup: Partial<Setup>) =>
    market({ coins: [20, 20], phase: 'closing', turn: 1, lap: 3, ...setup });

  test('a lap is over when everyone had a turn', () => {
    expect(marketOf(ok(apply(closing({}), 1, endTurn))).lap).toBe(4);
    expect(marketOf(ok(apply(closing({ turn: 0 }), 0, endTurn))).lap).toBe(3);
  });

  test('never end the match', () => {
    const late = ok(apply(closing({ lap: 100 }), 1, endTurn));
    expect(late).toMatchObject({ phase: 'turn', turn: 0, market: { lap: 101 } });
  });
});

describe('the ranking', () => {
  test('whoever lasted longer comes first, bankrupt or not', () => {
    const over = {
      ...market({
        coins: [0, 40, 30, 0],
        out: [true, true, false, true],
        phase: 'matchOver',
        market: {
          fallen: [
            { seat: 3, left: false },
            { seat: 1, left: true },
            { seat: 0, left: false },
          ],
        },
      }),
      winner: 2 as Seat,
    };
    expect(rankingOf(over).map(({ seat, place }) => [seat, place])).toEqual([
      [2, 1],
      [0, 2],
      [1, 3],
      [3, 4],
    ]);
  });
});

describe('out of time', () => {
  test('the whole turn is played: roll, buy nothing, pass the turn', () => {
    const state = market({ coins: [20, 20], dice: [[1, 4]] });
    const next = ok(apply(state, 0, timeout));
    expect(next).toMatchObject({ phase: 'turn', turn: 1, timeouts: [1, 0] });
    expect(marketOf(next)).toMatchObject({ coins: [20, 20], cells: [5, 0] });
  });

  test('rent is paid in full, with a loan first and then the property with the lowest rent', () => {
    const state = (loan: number) =>
      market({
        coins: [1, 20],
        owned: [
          [[tahu], [padang]],
          [[pisang, 1], [risoles]],
        ],
        dice: [[1, 4]],
        market: { shouts: [true, true], loans: [loan, 0] },
      });
    const lent = marketOf(ok(apply(state(0), 0, timeout)));
    expect(lent).toMatchObject({ coins: [3, 28], loans: [10, 0], shouts: [true, true] });
    // 1 coin and 3 for the cheap property are not enough for 8, so the other goes too.
    const pawned = marketOf(ok(apply(state(20), 0, timeout)));
    expect(pawned.coins).toEqual([8, 28]);
    expect([tahu, padang].map((city) => pawned.properties[city]?.pawned)).toEqual([true, true]);
  });

  test.each(['buy', 'rent', 'closing'] as const)('in %s', (phase) => {
    const state = market({
      coins: [20, 20],
      cells: [5, 0],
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
    expect(marketOf(next).properties[tahu]).toEqual(unowned);
    expect(marketOf(next).coins[0]).toBe(20);
  });

  test('leaves the match to the last one', () => {
    const state = market({ coins: [5, 90], owned: [[], [[padang]]] });
    expect(ok(apply(state, 1, forfeit))).toMatchObject({ phase: 'matchOver', winner: 0 });
  });

  test.each(['turn', 'buy', 'closing'] as const)('on their turn, in %s', (phase) => {
    const next = ok(apply(three({ phase, cells: [13, 0, 0] }), 0, forfeit));
    expect(next).toMatchObject({ phase: 'turn', turn: 1 });
  });

  test('has a place by how long they lasted', () => {
    const next = ok(apply(three({ lap: 6 }), 1, forfeit));
    expect(marketOf(next).fallen).toEqual([{ seat: 1, left: true }]);
    const over = ok(apply(next, 0, forfeit));
    expect(over).toMatchObject({ phase: 'matchOver', winner: 2 });
    expect(rankingOf(over).map(({ seat }) => seat)).toEqual([2, 0, 1]);
  });

  const renting = (phase: 'rent' | 'debt', coins: number) =>
    three({
      phase,
      coins: [coins, 20, 20],
      cells: [5, 0, 0],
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
    // 8 coins and a loan of 10.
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
    [[tahu], [bakwan], [bakso], [cubit, 0, true]],
    [[pisang], [soto]],
  ];
  const at = (phase: Phase, cell: number, extra: Partial<Market> = {}) =>
    market({
      coins: [30, 30, 30],
      phase,
      owned,
      cells: [cell, 0, 0],
      turn: phase === 'offer' ? 1 : 0,
      market: { shouts: [true, true, true], loans: [10, 0, 0], ...extra },
    });
  const bank = ['borrow', 'repay', 'pawn', 'redeem'] as const;
  const states: [Phase, GameState, Action['type'][]][] = [
    ['turn', at('turn', 0), ['roll', ...bank]],
    ['buy', at('buy', 9), ['buy', 'pass', ...bank]],
    ['rent', at('rent', 5), ['payRent']],
    ['debt', at('debt', 5, { debt: { amount: 99, to: 1, reason: 'rent' } }), ['borrow', 'pawn']],
    ['closing', at('closing', 0), ['build', 'offerSwap', 'endTurn', ...bank]],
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
    borrow,
    repay,
    pawn(tahu),
    redeem(cubit),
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

// Each of them takes hundreds of steps, until one player is left.
test('3,000 random matches: coins add up, nobody can give anything away, and the last one left wins', async () => {
  await fc.assert(
    fc.property(
      rulesArbitrary,
      rngArbitrary,
      fc.nat(),
      fc.integer({ min: 2, max: 4 }),
      (rules, rngState, seed, players) => {
        const play = {
          ...rules,
          game: 'juragan',
          match: 'one',
          duration: 0,
          teams: false,
        } as const;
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
              // Whoever is owed takes over everything from a bankrupt player.
              const inherits = events.some(
                (event) => event.type === 'bankrupt' && event.to === other,
              );
              if (other === seat || byLuck || drew || inherits) return;
              // Coins from the bank pay what is owed, and so does leaving.
              const pays = ['borrow', 'pawn', 'forfeit'].includes(action.type);
              const rent = pays ? sumFor(events, other) : 0;
              const gain = worthOf(now, other) - worthOf(was, other);
              check(gain <= rent, `${action.type} makes a rival ${gain} richer`);
            });
            const standing = now.seats.filter(
              (other) => !now.fallen.some((one) => one.seat === other),
            );
            const isOver = state.phase === 'matchOver';
            check(isOver === (standing.length === 1), `${standing.length} left`);
            check(!isOver || state.winner === standing[0], 'the wrong winner');
            check(now.fallen.length === now.seats.length - standing.length, 'out twice');
          },
          players,
        );
      },
    ),
    { numRuns: 3_000 },
  );
}, 120_000);

function checkTable({ phase, pausedFrom, out }: GameState, now: Market): void {
  check(
    now.coins.every((coins) => Number.isInteger(coins) && coins >= 0),
    'less than no coins',
  );
  check(
    now.cells.every((cell) => cell >= 0 && cell < 32),
    'off the board',
  );
  check(
    now.loans.every((loan) => loan >= 0 && loan <= 20),
    'a loan above the limit',
  );
  check(
    now.properties.every(({ owner, pawned }) => owner !== null || !pawned),
    'the bank pawned a property',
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
