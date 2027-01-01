import { randomInt } from './rng';
import type {
  Action,
  Chance,
  Color,
  Debt,
  Fund,
  GameEvent,
  Market,
  PaymentReason,
  Phase,
  Rules,
  Seat,
  Surprise,
} from './types';

// Siji Juragan: travel the country, buy cities and collect rent. The richest player wins when the
// last lap is over. No choice may ever make another player richer, apart from the rent they are
// owed: that is what keeps two friends from playing as one (see docs/rencana-fitur.md).

export const maxTraders = 4;
export const isTrading = (rules: Rules) => rules.game === 'juragan';

const startingCoins = 60;
// What every later place in the turn order gets on top, to make up for going later.
const lateBonus = { 10: 3, 15: 4 } as const;
export const gateCoins = 10;
export const bail = 4;
export const topLevel = 3;
export const startingOffers = 3;
const jailTurns = 2;
// The third double in a row is not walked.
const mostDoubles = 3;

type CellKind =
  | 'gate'
  | 'property'
  | 'chance'
  | 'fund'
  | 'incomeTax'
  | 'propertyTax'
  | 'jail'
  | 'rest'
  | 'police';
const specialCells: Record<number, CellKind> = {
  0: 'gate',
  3: 'incomeTax',
  7: 'jail',
  9: 'fund',
  14: 'rest',
  17: 'chance',
  21: 'police',
  26: 'propertyTax',
};
export const cellCount = 28;
export const jailCell = 7;
export const cellKind = (cell: number): CellKind => specialCells[cell] ?? 'property';

// Cities go by color. The rent of a utility is its `rent` times the dice.
export type PropertyGroup = Color | 'transport' | 'utility';
export type Property = { cell: number; group: PropertyGroup; price: number; rent: number };
// First the cities in the order of the board, then the others; the app holds their names.
export const properties: Property[] = [
  { cell: 1, group: 'koral', price: 6, rent: 2 },
  { cell: 2, group: 'koral', price: 7, rent: 2 },
  { cell: 4, group: 'koral', price: 8, rent: 2 },
  { cell: 6, group: 'koral', price: 9, rent: 2 },
  { cell: 8, group: 'kunyit', price: 10, rent: 3 },
  { cell: 10, group: 'kunyit', price: 11, rent: 3 },
  { cell: 11, group: 'kunyit', price: 12, rent: 3 },
  { cell: 13, group: 'kunyit', price: 13, rent: 3 },
  { cell: 15, group: 'laut', price: 14, rent: 4 },
  { cell: 16, group: 'laut', price: 15, rent: 4 },
  { cell: 18, group: 'laut', price: 16, rent: 4 },
  { cell: 20, group: 'laut', price: 17, rent: 4 },
  { cell: 22, group: 'plum', price: 18, rent: 5 },
  { cell: 24, group: 'plum', price: 20, rent: 5 },
  { cell: 25, group: 'plum', price: 22, rent: 6 },
  { cell: 27, group: 'plum', price: 24, rent: 6 },
  { cell: 5, group: 'transport', price: 14, rent: 6 },
  { cell: 19, group: 'transport', price: 14, rent: 6 },
  { cell: 12, group: 'utility', price: 12, rent: 1 },
  { cell: 23, group: 'utility', price: 12, rent: 1 },
];
export const groupOf = (property: number) => properties[property]?.group;
// Only a city has buildings: a house, a hotel, and then its landmark.
export const isCity = (property: number) =>
  !['transport', 'utility', undefined].includes(groupOf(property));
// -1 for a cell without a property.
export const propertyAt = (cell: number) =>
  properties.findIndex((property) => property.cell === cell);

// The cards of both decks. Every draw is from the whole deck.
export const chances: Chance[] = [
  'sales',
  'lottery',
  'fine',
  'repairs',
  'gate',
  'group',
  'capital',
  'arrest',
];
export const funds: Fund[] = [
  'bonus',
  'refund',
  'contest',
  'savings',
  'hospital',
  'school',
  'pool',
  'shout',
];

// `order`: the players of this round, the first one to go in front. `seats`: the whole table.
export function startMarket(laps: Rules['laps'], order: Seat[], seats: Seat[]): Market {
  const coinsOf = (seat: Seat) =>
    order.includes(seat) ? startingCoins + lateBonus[laps] * order.indexOf(seat) : 0;
  return {
    seats: order,
    lap: 1,
    cells: seats.map(() => 0),
    coins: seats.map(coinsOf),
    properties: properties.map(() => ({ owner: null, level: 0 })),
    shouts: seats.map(() => true),
    jailed: seats.map(() => 0),
    offersLeft: seats.map(() => startingOffers),
    ledger: [],
    dice: null,
    doubles: 0,
    card: null,
    debt: null,
    offer: null,
  };
}

export const copyMarket = (market: Market): Market => ({
  ...market,
  cells: [...market.cells],
  coins: [...market.coins],
  properties: market.properties.map((property) => ({ ...property })),
  shouts: [...market.shouts],
  jailed: [...market.jailed],
  offersLeft: [...market.offersLeft],
  ledger: [...market.ledger],
});

const coinsOf = (market: Market, seat: Seat) => market.coins[seat] ?? 0;
const levelOf = (market: Market, property: number) => market.properties[property]?.level ?? 0;
const ownerOf = (market: Market, property: number) => market.properties[property]?.owner ?? null;

// What the next stage of a city costs, compared with its land: a house, a hotel, and a landmark.
const stageCosts = [0.5, 1, 1.5];
export const buildingCost = (property: number, level: number) =>
  Math.ceil((properties[property]?.price ?? 0) * (stageCosts[level - 1] ?? 0));
export function valueOf(market: Market, property: number): number {
  const price = properties[property]?.price ?? 0;
  return Array.from({ length: levelOf(market, property) }).reduce<number>(
    (sum, _, index) => sum + buildingCost(property, index + 1),
    price,
  );
}
// What the market gives for a property when its owner is short of coins.
export const salePrice = (market: Market, property: number) =>
  Math.floor(valueOf(market, property) / 2);

export const propertiesOf = (market: Market, seat: Seat) =>
  market.properties.flatMap(({ owner }, property) => (owner === seat ? [property] : []));

export const worthOf = (market: Market, seat: Seat) =>
  propertiesOf(market, seat).reduce(
    (sum, property) => sum + valueOf(market, property),
    coinsOf(market, seat),
  );

export const ownedInGroup = (market: Market, seat: Seat, property: number) =>
  propertiesOf(market, seat).filter((own) => groupOf(own) === groupOf(property)).length;

// What the rent of a city is multiplied by: land, a house, a hotel, and a landmark.
const levelRents = [1, 2, 4, 7];
// Two dice together, on average.
const usualRoll = 7;

// The rent with this many of the group in one hand.
export function rentFor(property: number, owned: number, level = 0, roll = usualRoll): number {
  const { group, rent = 0 } = properties[property] ?? {};
  return rent * owned * (group === 'utility' ? roll : (levelRents[level] ?? 1));
}

// 0 for a property without an owner. A utility counts the dice on the table, or a usual roll.
export function rentOf(market: Market, property: number): number {
  const owner = ownerOf(market, property);
  if (owner === null) return 0;
  const roll = market.dice ? market.dice[0] + market.dice[1] : usualRoll;
  return rentFor(property, ownedInGroup(market, owner, property), levelOf(market, property), roll);
}

// The rent of all properties of a player together, whatever the dice are now.
export const incomeOf = (market: Market, seat: Seat) =>
  propertiesOf(market, seat).reduce((sum, own) => sum + rentOf({ ...market, dice: null }, own), 0);

// Compared from left to right, lower is better: worth, then coins, then going later.
export const marketOrder = (market: Market, seat: Seat) => [
  -worthOf(market, seat),
  -coinsOf(market, seat),
  -market.seats.indexOf(seat),
];

const levelsOf = (market: Market, seat: Seat) =>
  propertiesOf(market, seat).reduce((sum, own) => sum + levelOf(market, own), 0);

// A tenth of everything a player has, or one coin for every property and every stage built on it.
export function taxAt(market: Market, cell: number, seat: Seat): number {
  if (cellKind(cell) === 'incomeTax') return Math.ceil(worthOf(market, seat) / 10);
  return propertiesOf(market, seat).length + levelsOf(market, seat);
}

const canBuild = (market: Market, seat: Seat, property: number) =>
  isCity(property) &&
  levelOf(market, property) < topLevel &&
  coinsOf(market, seat) >= buildingCost(property, levelOf(market, property) + 1);

// A swap is one property for one property, both without buildings. The difference in price is settled
// in coins: below zero means that the player who offers gets it.
export const swapDue = (give: number, take: number) =>
  (properties[take]?.price ?? 0) - (properties[give]?.price ?? 0);

// How much more rent both players would get from a swap.
export function swapGains(market: Market, { give, take }: { give: number; take: number }) {
  const [from, to] = [ownerOf(market, give), ownerOf(market, take)];
  const after = copyMarket(market);
  after.properties[give] = { owner: to, level: 0 };
  after.properties[take] = { owner: from, level: 0 };
  const gain = (seat: Seat | null) =>
    seat === null ? 0 : incomeOf(after, seat) - incomeOf(market, seat);
  return { from: gain(from), to: gain(to) };
}

function swapsFor(market: Market, seat: Seat): Action[] {
  if ((market.offersLeft[seat] ?? 0) === 0) return [];
  const isBare = (property: number) => levelOf(market, property) === 0;
  const own = propertiesOf(market, seat).filter(isBare);
  return market.properties.flatMap(({ owner }, take) => {
    if (owner === null || owner === seat || !isBare(take)) return [];
    return own
      .filter((give) => {
        const due = swapDue(give, take);
        return coinsOf(market, seat) >= due && coinsOf(market, owner) >= -due;
      })
      .map((give): Action => ({ type: 'offerSwap', give, take }));
  });
}

// Everything the player who has to decide may do in this phase. The engine, the bots and the
// screens all use it.
export function marketMoves(market: Market, phase: Phase, seat: Seat): Action[] {
  switch (phase) {
    case 'turn':
      return [{ type: 'roll' }];
    case 'buy':
      return [{ type: 'buy' }, { type: 'pass' }];
    case 'rent':
      return [
        { type: 'payRent', siji: false },
        { type: 'payRent', siji: true },
      ];
    case 'debt':
      return propertiesOf(market, seat).map((property) => ({ type: 'sell', property }));
    case 'closing': {
      const builds = propertiesOf(market, seat)
        .filter((property) => canBuild(market, seat, property))
        .map((property): Action => ({ type: 'build', property }));
      return [...builds, ...swapsFor(market, seat), { type: 'endTurn' }];
    }
    case 'offer':
      return [
        { type: 'answerSwap', accept: true },
        { type: 'answerSwap', accept: false },
      ];
    default:
      return [];
  }
}

function cheapestProperty(market: Market, seat: Seat): number | undefined {
  const [cheapest] = propertiesOf(market, seat).sort(
    (one, other) => rentOf(market, one) - rentOf(market, other),
  );
  return cheapest;
}

// What the server does for a player who is out of time.
export function idleMove(market: Market, phase: Phase, seat: Seat): Action {
  switch (phase) {
    case 'buy':
      return { type: 'pass' };
    case 'rent':
      return { type: 'payRent', siji: false };
    case 'debt':
      return { type: 'sell', property: cheapestProperty(market, seat) ?? -1 };
    case 'closing':
      return { type: 'endTurn' };
    case 'offer':
      return { type: 'answerSwap', accept: false };
    default:
      return { type: 'roll' };
  }
}

// One move at the market. The functions below change `market` and `rngState`, and return the
// phase that follows, or null when the turn is over.
export type Deal = {
  market: Market;
  seat: Seat; // who makes the move
  rivals: Seat[]; // the others still in the match
  rngState: number[];
  events: GameEvent[];
};
type Next = Phase | null;

export function trade(deal: Deal, phase: Phase, action: Action): Next | 'illegal_action' {
  const moves = marketMoves(deal.market, phase, deal.seat);
  if (!moves.some((move) => isSame(move, action))) return 'illegal_action';
  switch (action.type) {
    case 'roll':
      return roll(deal);
    case 'buy':
      return buy(deal);
    case 'pass':
      return landed(deal);
    case 'payRent':
      return payRent(deal, action.siji);
    case 'sell':
      return sell(deal, action.property);
    case 'build':
      return build(deal, action.property);
    case 'offerSwap':
      return offerSwap(deal, action);
    case 'answerSwap':
      return answerSwap(deal, action.accept);
    default:
      return null; // endTurn
  }
}

// The action may also have a rev.
function isSame(move: Action, action: Action): boolean {
  const given = new Map<string, unknown>(Object.entries(action));
  return Object.entries(move).every(([key, value]) => given.get(key) === value);
}

// The only way coins move, so the ledger and the events add up to what everyone has. null is the
// market.
function pay(
  { market, events }: Deal,
  from: Seat | null,
  to: Seat | null,
  amount: number,
  reason: PaymentReason,
): void {
  if (amount === 0) return;
  if (from !== null) market.coins[from] = coinsOf(market, from) - amount;
  if (to !== null) market.coins[to] = coinsOf(market, to) + amount;
  market.ledger.push({ lap: market.lap, from, to, amount, reason });
  events.push({ type: 'paid', from, to, amount, reason });
}

function roll(deal: Deal): Next {
  const { market, seat, rngState, events } = deal;
  const dice: [number, number] = [1 + randomInt(rngState, 6), 1 + randomInt(rngState, 6)];
  const steps = dice[0] + dice[1];
  const double = dice[0] === dice[1];
  market.dice = dice;
  const jailed = market.jailed[seat] ?? 0;
  if (jailed > 0) {
    events.push({ type: 'rolledDice', seat, dice });
    market.jailed[seat] = double ? 0 : jailed - 1;
    if (double) return walk(deal, steps);
    if (jailed > 1) return close(deal);
    return charge(deal, { amount: bail, to: null, reason: 'bail' });
  }
  market.doubles = double ? market.doubles + 1 : 0;
  const third = market.doubles === mostDoubles;
  events.push({ type: 'rolledDice', seat, dice, ...(third && { third }) });
  if (third) return goToJail(deal);
  return walk(deal, steps);
}

function walk(deal: Deal, steps: number): Next {
  const { market, seat, events } = deal;
  const from = market.cells[seat] ?? 0;
  const to = (from + steps) % cellCount;
  market.cells[seat] = to;
  events.push({ type: 'walked', seat, from, to });
  if (from + steps >= cellCount) pay(deal, null, seat, gateCoins, 'gate');
  return land(deal);
}

// Straight to jail, without passing the gate.
function goToJail(deal: Deal): Next {
  const { market, seat, events } = deal;
  market.cells[seat] = jailCell;
  market.jailed[seat] = jailTurns;
  events.push({ type: 'jailed', seat });
  return landed(deal);
}

function land(deal: Deal): Next {
  const { market, seat } = deal;
  const cell = market.cells[seat] ?? 0;
  switch (cellKind(cell)) {
    case 'property':
      return visit(deal, propertyAt(cell));
    case 'chance':
      return takeCard(deal, chances);
    case 'fund':
      return takeCard(deal, funds);
    case 'incomeTax':
    case 'propertyTax':
      return charge(deal, { amount: taxAt(market, cell, seat), to: null, reason: 'tax' });
    case 'rest':
      return regain(deal);
    case 'police':
      return goToJail(deal);
    default:
      return landed(deal);
  }
}

function regain(deal: Deal): Next {
  const { market, seat, events } = deal;
  if (!market.shouts[seat]) events.push({ type: 'regained', seat });
  market.shouts[seat] = true;
  return landed(deal);
}

function visit(deal: Deal, property: number): Next {
  const { market, seat } = deal;
  const owner = ownerOf(market, property);
  if (owner === seat) return landed(deal);
  if (owner === null) {
    return coinsOf(market, seat) >= (properties[property]?.price ?? 0) ? 'buy' : landed(deal);
  }
  return market.shouts[seat] ? 'rent' : payRent(deal, false);
}

// The cell is dealt with: another roll after a double, or the last choice of the turn.
function landed(deal: Deal): Next {
  const { market, seat } = deal;
  if (market.doubles > 0 && market.jailed[seat] === 0) return 'turn';
  return close(deal);
}

const close = ({ market, seat }: Deal): Next =>
  marketMoves(market, 'closing', seat).length > 1 ? 'closing' : null;

const currentProperty = ({ market, seat }: Deal) => propertyAt(market.cells[seat] ?? 0);

function rentDebt(deal: Deal): Debt {
  const property = currentProperty(deal);
  return {
    amount: rentOf(deal.market, property),
    to: ownerOf(deal.market, property),
    reason: 'rent',
  };
}

function payRent(deal: Deal, siji: boolean): Next {
  const { market, seat, events } = deal;
  const debt = rentDebt(deal);
  if (!siji) return charge(deal, debt);
  market.shouts[seat] = false;
  events.push({ type: 'haggled', seat, rent: debt.amount });
  return charge(deal, { ...debt, amount: 1 });
}

// A player without enough coins sells properties first. With nothing left to sell, the rest of the
// debt is forgiven.
function charge(deal: Deal, debt: Debt): Next {
  const { market, seat } = deal;
  if (coinsOf(market, seat) < debt.amount && propertiesOf(market, seat).length > 0) {
    market.debt = debt;
    return 'debt';
  }
  settle(deal, debt);
  // The way out of jail was paid, and the dice still count.
  if (debt.reason === 'bail') {
    const [one, other] = market.dice ?? [0, 0];
    return walk(deal, one + other);
  }
  return landed(deal);
}

function settle(deal: Deal, { amount, to, reason }: Debt): void {
  const { market, seat, events } = deal;
  const paid = Math.min(amount, coinsOf(market, seat));
  market.debt = null;
  pay(deal, seat, to, paid, reason);
  if (paid < amount) events.push({ type: 'forgiven', seat, amount: amount - paid });
}

function sellProperty(deal: Deal, property: number): void {
  const { market, seat, events } = deal;
  const price = salePrice(market, property);
  market.properties[property] = { owner: null, level: 0 };
  events.push({ type: 'sold', seat, property });
  pay(deal, null, seat, price, 'sale');
}

function sell(deal: Deal, property: number): Next {
  sellProperty(deal, property);
  const { debt } = deal.market;
  return debt ? charge(deal, debt) : landed(deal);
}

// What these cards bring, or cost.
const cardGains: Partial<Record<Surprise, number>> = {
  sales: 8,
  lottery: 5,
  bonus: 10,
  savings: 4,
  refund: 3,
  contest: 2,
};
const cardCosts: Partial<Record<Surprise, number>> = { fine: 6, hospital: 5, school: 3 };
const repairCost = 2; // for every stage
const poolShare = 3;
const capital = 27;

function takeCard(deal: Deal, deck: Surprise[]): Next {
  const { market, seat, rivals, rngState, events } = deal;
  const card = deck[randomInt(rngState, deck.length)] ?? 'sales';
  const here = market.cells[seat] ?? 0;
  market.card = card;
  events.push({ type: 'surprised', seat, card });
  switch (card) {
    case 'repairs':
      return charge(deal, {
        amount: repairCost * levelsOf(market, seat),
        to: null,
        reason: 'card',
      });
    case 'gate':
      return walk(deal, cellCount - here);
    case 'group':
      return walk(deal, 3);
    case 'capital':
      return walk(deal, capital - here);
    case 'arrest':
      return goToJail(deal);
    case 'pool':
      for (const rival of rivals) {
        pay(deal, rival, seat, Math.min(poolShare, coinsOf(market, rival)), 'card');
      }
      return landed(deal);
    case 'shout':
      return regain(deal);
    default: {
      pay(deal, null, seat, cardGains[card] ?? 0, 'card');
      return charge(deal, { amount: cardCosts[card] ?? 0, to: null, reason: 'card' });
    }
  }
}

function buy(deal: Deal): Next {
  const { market, seat, events } = deal;
  const property = currentProperty(deal);
  market.properties[property] = { owner: seat, level: 0 };
  events.push({ type: 'bought', seat, property });
  pay(deal, seat, null, properties[property]?.price ?? 0, 'purchase');
  return landed(deal);
}

function build(deal: Deal, property: number): Next {
  const { market, seat, events } = deal;
  const level = levelOf(market, property) + 1;
  market.properties[property] = { owner: seat, level };
  events.push({ type: 'built', seat, property, level });
  pay(deal, seat, null, buildingCost(property, level), 'building');
  return null;
}

function offerSwap(deal: Deal, { give, take }: { give: number; take: number }): Next {
  const { market, seat, events } = deal;
  const offer = { from: seat, give, take, due: swapDue(give, take) };
  market.offersLeft[seat] = (market.offersLeft[seat] ?? 0) - 1;
  market.offer = offer;
  events.push({ type: 'offered', ...offer });
  return 'offer';
}

function answerSwap(deal: Deal, accept: boolean): Next {
  const { market, seat, events } = deal;
  const { offer } = market;
  market.offer = null;
  if (!offer) return null;
  const { from, give, take, due } = offer;
  events.push({ type: 'answered', seat, accept });
  if (!accept) return null;
  market.properties[give] = { owner: seat, level: 0 };
  market.properties[take] = { owner: from, level: 0 };
  if (due > 0) pay(deal, from, seat, due, 'swap');
  else pay(deal, seat, from, -due, 'swap');
  return null;
}

// Nobody leaves to get out of paying: what this player owes is paid first, from the sale of their
// properties if need be. The properties they still have go back to the market, never to another player.
// `phase`: what the market waits for from this player, or null when it waits for someone else.
export function leaveMarket(deal: Deal, phase: Phase | null): void {
  const { market, seat } = deal;
  const debt = phase === 'debt' ? market.debt : null;
  const owes = phase === 'rent' ? rentDebt(deal) : debt;
  if (owes) {
    let property = cheapestProperty(market, seat);
    while (property !== undefined && coinsOf(market, seat) < owes.amount) {
      sellProperty(deal, property);
      property = cheapestProperty(market, seat);
    }
    settle(deal, owes);
  }
  for (const property of propertiesOf(market, seat))
    market.properties[property] = { owner: null, level: 0 };
}

// Does the player on turn still have to pay `seat`?
export function isOwed(market: Market, phase: Phase, onTurn: Seat, seat: Seat): boolean {
  if (phase === 'debt') return market.debt?.to === seat;
  return phase === 'rent' && ownerOf(market, propertyAt(market.cells[onTurn] ?? 0)) === seat;
}

// The player who was owed this has left, so there is nobody to pay. The property is for sale again.
export function dropDebt(deal: Deal, phase: Phase): Next {
  if (phase === 'rent') return land(deal);
  deal.market.debt = null;
  return landed(deal);
}

export function clearTurn(market: Market): void {
  market.dice = null;
  market.doubles = 0;
  market.card = null;
  market.debt = null;
  market.offer = null;
}
