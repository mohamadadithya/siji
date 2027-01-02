import { randomInt, shuffle } from './rng';
import type {
  Action,
  Chance,
  Debt,
  Fund,
  GameEvent,
  Holding,
  Market,
  PaymentReason,
  Phase,
  Rules,
  Seat,
  Surprise,
} from './types';

// Siji Juragan: travel the country, buy cities and collect rent. Whoever cannot pay is out, and the
// last one left wins. No choice may ever make another player richer, apart from the rent they are
// owed, or all that is left of a bankrupt player: that is what keeps two friends from playing as one (see docs/rencana-fitur.md).

export const maxTraders = 4;
export const isTrading = (rules: Rules) => rules.game === 'juragan';

const startingCoins = 100;
// What every later place in the turn order gets on top, to make up for going later.
const lateBonus = 6;
// Everyone starts with a few properties, so there is rent to pay from the first lap.
const startingProperties = 2;
export const gateCoins = 15;
export const bail = 4;
export const topLevel = 3;
export const startingOffers = 3;
// The bank lends this much at a time. Passing the gate pays back an installment with interest over
// the whole loan, which the coins of the gate always cover.
export const loanStep = 10;
export const loanLimit = 20;
const installment = 5;
const interestOn = (amount: number) => Math.ceil(amount / 10);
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
  6: 'chance',
  8: 'jail',
  10: 'fund',
  16: 'rest',
  19: 'fund',
  22: 'chance',
  24: 'police',
  30: 'propertyTax',
};
export const cellCount = 32;
export const jailCell = 8;
export const cellKind = (cell: number): CellKind => specialCells[cell] ?? 'property';

// Cities go by region. The rent of a utility is its `rent` times the dice.
export type PropertyGroup = 'sumatra' | 'borneo' | 'east' | 'java' | 'transport' | 'utility';
export type Property = { cell: number; group: PropertyGroup; price: number; rent: number };
// First the cities in the order of the board, then the others; the app holds their names.
export const properties: Property[] = [
  { cell: 1, group: 'sumatra', price: 6, rent: 2 },
  { cell: 2, group: 'sumatra', price: 7, rent: 2 },
  { cell: 5, group: 'sumatra', price: 8, rent: 2 },
  { cell: 7, group: 'sumatra', price: 9, rent: 2 },
  { cell: 9, group: 'borneo', price: 10, rent: 3 },
  { cell: 11, group: 'borneo', price: 11, rent: 3 },
  { cell: 14, group: 'borneo', price: 12, rent: 3 },
  { cell: 15, group: 'borneo', price: 13, rent: 3 },
  { cell: 17, group: 'east', price: 14, rent: 4 },
  { cell: 18, group: 'east', price: 15, rent: 4 },
  { cell: 21, group: 'east', price: 16, rent: 4 },
  { cell: 23, group: 'east', price: 17, rent: 4 },
  { cell: 25, group: 'java', price: 18, rent: 5 },
  { cell: 27, group: 'java', price: 20, rent: 5 },
  { cell: 29, group: 'java', price: 22, rent: 6 },
  { cell: 31, group: 'java', price: 24, rent: 6 },
  { cell: 28, group: 'transport', price: 14, rent: 6 },
  { cell: 12, group: 'transport', price: 14, rent: 6 },
  { cell: 20, group: 'transport', price: 14, rent: 6 },
  { cell: 4, group: 'transport', price: 14, rent: 6 },
  { cell: 13, group: 'utility', price: 12, rent: 1 },
  { cell: 26, group: 'utility', price: 12, rent: 1 },
];
// Where two of the cards send you.
const harbor = 17;
const capital = 15;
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
  'viral',
  'harvest',
  'fine',
  'patrol',
  'flood',
  'repairs',
  'gate',
  'group',
  'capital',
  'ferry',
  'arrest',
];
export const funds: Fund[] = [
  'bonus',
  'refund',
  'contest',
  'savings',
  'bazaar',
  'wedding',
  'hospital',
  'school',
  'donation',
  'pool',
  'helpers',
  'shout',
];

const forSale = (): Holding => ({ owner: null, level: 0, pawned: false });
const heldBy = (owner: Seat | null, level = 0): Holding => ({ owner, level, pawned: false });

// `order`: the players of this round, the first one to go in front. `seats`: the whole table.
export function startMarket(rngState: number[], order: Seat[], seats: Seat[]): Market {
  const coinsOf = (seat: Seat) =>
    order.includes(seat) ? startingCoins + lateBonus * order.indexOf(seat) : 0;
  const numbers = properties.map((_, property) => property);
  shuffle(rngState, numbers);
  const holders = new Map(
    order.flatMap((seat) => numbers.splice(0, startingProperties).map((one) => [one, seat])),
  );
  return {
    seats: order,
    lap: 1,
    cells: seats.map(() => 0),
    coins: seats.map(coinsOf),
    loans: seats.map(() => 0),
    properties: properties.map((_, property) => heldBy(holders.get(property) ?? null)),
    shouts: seats.map(() => true),
    jailed: seats.map(() => 0),
    offersLeft: seats.map(() => startingOffers),
    fallen: [],
    ledger: [],
    dice: null,
    doubles: 0,
    card: null,
    borrowed: false,
    debt: null,
    offer: null,
  };
}

// Saved by a version with another board, or from when a match had a last lap. It cannot go on.
export const isOutdated = (market: Market | null) =>
  market !== null && (market.properties.length !== properties.length || !('fallen' in market));

export const copyMarket = (market: Market): Market => ({
  ...market,
  cells: [...market.cells],
  coins: [...market.coins],
  loans: [...market.loans],
  properties: market.properties.map((property) => ({ ...property })),
  shouts: [...market.shouts],
  jailed: [...market.jailed],
  offersLeft: [...market.offersLeft],
  fallen: [...market.fallen],
  ledger: [...market.ledger],
});

const coinsOf = (market: Market, seat: Seat) => market.coins[seat] ?? 0;
const levelOf = (market: Market, property: number) => market.properties[property]?.level ?? 0;
const loanOf = (market: Market, seat: Seat) => market.loans[seat] ?? 0;
const isPawned = (market: Market, property: number) => market.properties[property]?.pawned ?? false;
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
// What the bank lends on a property, and what it wants back for it.
export const pawnPrice = (market: Market, property: number) =>
  Math.floor(valueOf(market, property) / 2);
export const redeemPrice = (market: Market, property: number) =>
  pawnPrice(market, property) + interestOn(pawnPrice(market, property));

export const propertiesOf = (market: Market, seat: Seat) =>
  market.properties.flatMap(({ owner }, property) => (owner === seat ? [property] : []));

// What is owed to the bank counts against it, so a player in debt may be worth less than nothing.
export const worthOf = (market: Market, seat: Seat) =>
  propertiesOf(market, seat).reduce(
    (sum, property) =>
      sum +
      valueOf(market, property) -
      (isPawned(market, property) ? redeemPrice(market, property) : 0),
    coinsOf(market, seat) - loanOf(market, seat),
  );

// What passing the gate takes off the loan, and the interest on top.
export function installmentOf(market: Market, seat: Seat) {
  const loan = loanOf(market, seat);
  return { repayment: Math.min(installment, loan), interest: interestOn(loan) };
}

// Everything a player could still get from the bank.
const creditOf = (market: Market, seat: Seat) =>
  propertiesOf(market, seat)
    .filter((property) => !isPawned(market, property))
    .reduce(
      (sum, property) => sum + pawnPrice(market, property),
      Math.floor((loanLimit - loanOf(market, seat)) / loanStep) * loanStep,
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

// 0 for a property without an owner, or a pawned one. A utility counts the dice on the table, or a usual roll.
export function rentOf(market: Market, property: number): number {
  const owner = ownerOf(market, property);
  if (owner === null || isPawned(market, property)) return 0;
  const roll = market.dice ? market.dice[0] + market.dice[1] : usualRoll;
  return rentFor(property, ownedInGroup(market, owner, property), levelOf(market, property), roll);
}

// The rent of all properties of a player together, whatever the dice are now.
export const incomeOf = (market: Market, seat: Seat) =>
  propertiesOf(market, seat).reduce((sum, own) => sum + rentOf({ ...market, dice: null }, own), 0);

// Lower is better: whoever fell last, lasted longest.
export const lastedOrder = (market: Market, seat: Seat) =>
  -market.fallen.findIndex((one) => one.seat === seat);

const levelsOf = (market: Market, seat: Seat) =>
  propertiesOf(market, seat).reduce((sum, own) => sum + levelOf(market, own), 0);

// A tenth of everything a player has, or one coin for every property and every stage built on it.
export function taxAt(market: Market, cell: number, seat: Seat): number {
  if (cellKind(cell) === 'incomeTax') return Math.ceil(Math.max(0, worthOf(market, seat)) / 10);
  return propertiesOf(market, seat).length + levelsOf(market, seat);
}

const canBuild = (market: Market, seat: Seat, property: number) =>
  isCity(property) &&
  !isPawned(market, property) &&
  levelOf(market, property) < topLevel &&
  coinsOf(market, seat) >= buildingCost(property, levelOf(market, property) + 1);

// A swap is one property for one property, both without buildings and not pawned. The difference in price is settled
// in coins: below zero means that the player who offers gets it.
export const swapDue = (give: number, take: number) =>
  (properties[take]?.price ?? 0) - (properties[give]?.price ?? 0);

// How much more rent both players would get from a swap.
export function swapGains(market: Market, { give, take }: { give: number; take: number }) {
  const [from, to] = [ownerOf(market, give), ownerOf(market, take)];
  const after = copyMarket(market);
  after.properties[give] = heldBy(to);
  after.properties[take] = heldBy(from);
  const gain = (seat: Seat | null) =>
    seat === null ? 0 : incomeOf(after, seat) - incomeOf(market, seat);
  return { from: gain(from), to: gain(to) };
}

function swapsFor(market: Market, seat: Seat): Action[] {
  if ((market.offersLeft[seat] ?? 0) === 0) return [];
  const isBare = (property: number) =>
    levelOf(market, property) === 0 && !isPawned(market, property);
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

// Getting coins from the bank.
function creditMoves(market: Market, seat: Seat): Action[] {
  const pawns = propertiesOf(market, seat)
    .filter((property) => !isPawned(market, property))
    .map((property): Action => ({ type: 'pawn', property }));
  const canBorrow = loanOf(market, seat) + loanStep <= loanLimit;
  return canBorrow ? [{ type: 'borrow' }, ...pawns] : pawns;
}

// Everything the bank does for this player now.
function bankMoves(market: Market, seat: Seat): Action[] {
  const loan = loanOf(market, seat);
  const redeems = propertiesOf(market, seat)
    .filter(
      (property) =>
        isPawned(market, property) && coinsOf(market, seat) >= redeemPrice(market, property),
    )
    .map((property): Action => ({ type: 'redeem', property }));
  const canRepay = loan > 0 && !market.borrowed && coinsOf(market, seat) >= loan;
  return [
    ...creditMoves(market, seat),
    ...redeems,
    ...(canRepay ? [{ type: 'repay' } as const] : []),
  ];
}

function closingMoves(market: Market, seat: Seat): Action[] {
  const builds = propertiesOf(market, seat)
    .filter((property) => canBuild(market, seat, property))
    .map((property): Action => ({ type: 'build', property }));
  return [...builds, ...swapsFor(market, seat)];
}

// Everything the player who has to decide may do in this phase. The engine, the bots and the
// screens all use it.
export function marketMoves(market: Market, phase: Phase, seat: Seat): Action[] {
  switch (phase) {
    case 'turn':
      return [{ type: 'roll' }, ...bankMoves(market, seat)];
    case 'buy': {
      const { price = 0 } = properties[propertyAt(market.cells[seat] ?? 0)] ?? {};
      const buys: Action[] = coinsOf(market, seat) >= price ? [{ type: 'buy' }] : [];
      return [...buys, { type: 'pass' }, ...bankMoves(market, seat)];
    }
    case 'rent':
      return [
        { type: 'payRent', siji: false },
        { type: 'payRent', siji: true },
      ];
    case 'debt':
      return creditMoves(market, seat);
    case 'closing':
      return [...closingMoves(market, seat), { type: 'endTurn' }, ...bankMoves(market, seat)];
    case 'offer':
      return [
        { type: 'answerSwap', accept: true },
        { type: 'answerSwap', accept: false },
      ];
    default:
      return [];
  }
}

// How to pay a debt when nobody chooses: a loan first, then the property whose rent is missed the
// least. Nothing once the bank lends no more.
function wayToPay(market: Market, seat: Seat): Action | undefined {
  const rentOfPawn = (move: Action) => (move.type === 'pawn' ? rentOf(market, move.property) : -1);
  return creditMoves(market, seat).sort((one, other) => rentOfPawn(one) - rentOfPawn(other))[0];
}

// What the server does for a player who is out of time.
export function idleMove(market: Market, phase: Phase, seat: Seat): Action {
  switch (phase) {
    case 'buy':
      return { type: 'pass' };
    case 'rent':
      return { type: 'payRent', siji: false };
    case 'debt':
      return wayToPay(market, seat) ?? { type: 'borrow' };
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
    case 'borrow':
    case 'repay':
    case 'pawn':
    case 'redeem':
      return visitBank(deal, phase, action);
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
// bank.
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
  if (from + steps >= cellCount) {
    const { repayment, interest } = installmentOf(market, seat);
    pay(deal, null, seat, gateCoins, 'gate');
    pay(deal, seat, null, interest, 'interest');
    payOff(deal, repayment);
  }
  return land(deal);
}

// Forward to this cell.
function travel(deal: Deal, to: number): Next {
  const here = deal.market.cells[deal.seat] ?? 0;
  return walk(deal, (to - here + cellCount) % cellCount);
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
  if (owner === seat || isPawned(market, property)) return landed(deal);
  if (owner === null) {
    const most = coinsOf(market, seat) + creditOf(market, seat);
    return most >= (properties[property]?.price ?? 0) ? 'buy' : landed(deal);
  }
  return market.shouts[seat] ? 'rent' : payRent(deal, false);
}

// The cell is dealt with: another roll after a double, or the last choice of the turn.
function landed(deal: Deal): Next {
  const { market, seat } = deal;
  if (market.doubles > 0 && market.jailed[seat] === 0) return 'turn';
  return close(deal);
}

// The bank is open in every turn before the roll, so it alone is no reason to ask.
const close = ({ market, seat }: Deal): Next =>
  closingMoves(market, seat).length > 0 ? 'closing' : null;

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

// A player without enough coins goes to the bank first. Once it lends no more, they are bankrupt.
function charge(deal: Deal, debt: Debt): Next {
  const { market, seat } = deal;
  if (coinsOf(market, seat) < debt.amount && creditMoves(market, seat).length > 0) {
    market.debt = debt;
    return 'debt';
  }
  settle(deal, debt);
  if (market.fallen.some((one) => one.seat === seat)) return null;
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
  if (paid === amount) return;
  // Whoever is owed the rent takes over everything, with the buildings and what is pawned.
  for (const property of propertiesOf(market, seat)) {
    const { level, pawned } = market.properties[property] ?? forSale();
    market.properties[property] = to === null ? forSale() : { owner: to, level, pawned };
  }
  market.loans[seat] = 0;
  events.push({ type: 'bankrupt', seat, to, amount: amount - paid });
  fall(market, seat, false);
}

export function fall(market: Market, seat: Seat, left: boolean): void {
  market.fallen.push({ seat, left });
}

function payOff(deal: Deal, amount: number): void {
  const { market, seat } = deal;
  market.loans[seat] = loanOf(market, seat) - amount;
  pay(deal, seat, null, amount, 'repayment');
}

function setPawned({ market }: Deal, property: number, pawned: boolean): void {
  const { owner, level } = market.properties[property] ?? forSale();
  market.properties[property] = { owner, level, pawned };
}

type BankMove = Extract<Action, { type: 'borrow' | 'repay' | 'pawn' | 'redeem' }>;
const isBankMove = (move: Action | undefined): move is BankMove =>
  move !== undefined && ['borrow', 'repay', 'pawn', 'redeem'].includes(move.type);

function useBank(deal: Deal, move: BankMove): void {
  const { market, seat, events } = deal;
  switch (move.type) {
    case 'borrow':
      market.loans[seat] = loanOf(market, seat) + loanStep;
      market.borrowed = true;
      return pay(deal, null, seat, loanStep, 'loan');
    case 'repay':
      return payOff(deal, loanOf(market, seat));
    case 'pawn':
      setPawned(deal, move.property, true);
      events.push({ type: 'pawned', seat, property: move.property });
      return pay(deal, null, seat, pawnPrice(market, move.property), 'pawn');
    case 'redeem':
      setPawned(deal, move.property, false);
      events.push({ type: 'redeemed', seat, property: move.property });
      return pay(deal, seat, null, redeemPrice(market, move.property), 'redemption');
  }
}

// Afterwards the same decision is still there, or the debt is paid.
function visitBank(deal: Deal, phase: Phase, move: BankMove): Next {
  useBank(deal, move);
  const { debt } = deal.market;
  return debt ? charge(deal, debt) : phase;
}

// What these cards bring, or cost.
const cardGains: Partial<Record<Surprise, number>> = {
  sales: 8,
  viral: 6,
  harvest: 5,
  bonus: 10,
  bazaar: 6,
  savings: 4,
  refund: 3,
  contest: 2,
};
const cardCosts: Partial<Record<Surprise, number>> = {
  fine: 6,
  patrol: 3,
  hospital: 5,
  donation: 4,
  school: 3,
  wedding: 2,
};
const repairCost = 2; // for every stage
const poolShare = 3;

// The neighbors build the next stage of a city for nothing, where that is the cheapest.
function buildTogether({ market, seat, events }: Deal): void {
  const costOf = (property: number) => buildingCost(property, levelOf(market, property) + 1);
  const [city] = propertiesOf(market, seat)
    .filter((own) => isCity(own) && !isPawned(market, own) && levelOf(market, own) < topLevel)
    .sort((one, other) => costOf(one) - costOf(other));
  if (city === undefined) return;
  const level = levelOf(market, city) + 1;
  market.properties[city] = heldBy(seat, level);
  events.push({ type: 'built', seat, property: city, level });
}

function takeCard(deal: Deal, deck: Surprise[]): Next {
  const { market, seat, rivals, rngState, events } = deal;
  const card = deck[randomInt(rngState, deck.length)] ?? 'sales';
  market.card = card;
  events.push({ type: 'surprised', seat, card });
  switch (card) {
    case 'repairs':
      return charge(deal, {
        amount: repairCost * levelsOf(market, seat),
        to: null,
        reason: 'card',
      });
    case 'flood':
      return charge(deal, {
        amount: propertiesOf(market, seat).length,
        to: null,
        reason: 'card',
      });
    case 'gate':
      return travel(deal, 0);
    case 'group':
      return walk(deal, 3);
    case 'capital':
      return travel(deal, properties[capital]?.cell ?? 0);
    case 'ferry':
      return travel(deal, properties[harbor]?.cell ?? 0);
    case 'arrest':
      return goToJail(deal);
    case 'pool':
      for (const rival of rivals) {
        pay(deal, rival, seat, Math.min(poolShare, coinsOf(market, rival)), 'card');
      }
      return landed(deal);
    case 'helpers':
      buildTogether(deal);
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
  market.properties[property] = heldBy(seat);
  events.push({ type: 'bought', seat, property });
  pay(deal, seat, null, properties[property]?.price ?? 0, 'purchase');
  return landed(deal);
}

function build(deal: Deal, property: number): Next {
  const { market, seat, events } = deal;
  const level = levelOf(market, property) + 1;
  market.properties[property] = heldBy(seat, level);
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
  market.properties[give] = heldBy(seat);
  market.properties[take] = heldBy(from);
  if (due > 0) pay(deal, from, seat, due, 'swap');
  else pay(deal, seat, from, -due, 'swap');
  return null;
}

// Nobody leaves to get out of paying: what this player owes is paid first, with the help of the bank
// if need be. Their properties go back to the bank, never to another player.
// `phase`: what the market waits for from this player, or null when it waits for someone else.
export function leaveMarket(deal: Deal, phase: Phase | null): void {
  const { market, seat } = deal;
  const debt = phase === 'debt' ? market.debt : null;
  const owes = phase === 'rent' ? rentDebt(deal) : debt;
  if (owes) {
    while (coinsOf(market, seat) < owes.amount) {
      const move = wayToPay(market, seat);
      if (!isBankMove(move)) break;
      useBank(deal, move);
    }
    settle(deal, owes);
  }
  for (const property of propertiesOf(market, seat)) market.properties[property] = forSale();
  market.loans[seat] = 0;
  if (!market.fallen.some((one) => one.seat === seat)) fall(market, seat, true);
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
  market.borrowed = false;
  market.debt = null;
  market.offer = null;
}
