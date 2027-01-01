import { randomInt } from './rng';
import type {
  Action,
  Color,
  Debt,
  GameEvent,
  Market,
  PaymentReason,
  Phase,
  Rules,
  Seat,
  Surprise,
} from './types';

// Siji Juragan: walk around the market, buy stalls and collect rent. The richest player wins when
// the market closes. No choice may ever make another player richer, apart from the rent they are
// owed: that is what keeps two friends from playing as one (see docs/rencana-fitur.md).

export const maxTraders = 4;
export const isTrading = (rules: Rules) => rules.game === 'juragan';

const startingCoins = 60;
// What every later place in the turn order gets on top, to make up for going later.
const lateBonus = { 10: 3, 15: 4 } as const;
export const gateCoins = 10;
export const securityFee = 5;
export const shelterFee = 4;
export const topLevel = 3;
export const startingOffers = 3;
const soakedTurns = 2;
// The third double in a row is not walked.
const mostDoubles = 3;

type CellKind = 'gate' | 'stall' | 'card' | 'security' | 'rain' | 'ride' | 'rest' | 'guard';
const specialCells: Record<number, CellKind> = {
  0: 'gate',
  3: 'card',
  5: 'security',
  7: 'rain',
  9: 'card',
  12: 'ride',
  14: 'rest',
  17: 'card',
  19: 'security',
  21: 'guard',
  23: 'card',
  26: 'ride',
};
export const cellCount = 28;
const rainCell = 7;
export const longestRide = 6;
export const cellKind = (cell: number): CellKind => specialCells[cell] ?? 'stall';

export type Stall = { cell: number; color: Color; price: number; rent: number };
// In the order of the board; the app holds their names.
export const stalls: Stall[] = [
  { cell: 1, color: 'koral', price: 6, rent: 2 },
  { cell: 2, color: 'koral', price: 7, rent: 2 },
  { cell: 4, color: 'koral', price: 8, rent: 2 },
  { cell: 6, color: 'koral', price: 9, rent: 2 },
  { cell: 8, color: 'kunyit', price: 10, rent: 3 },
  { cell: 10, color: 'kunyit', price: 11, rent: 3 },
  { cell: 11, color: 'kunyit', price: 12, rent: 3 },
  { cell: 13, color: 'kunyit', price: 13, rent: 3 },
  { cell: 15, color: 'laut', price: 14, rent: 4 },
  { cell: 16, color: 'laut', price: 15, rent: 4 },
  { cell: 18, color: 'laut', price: 16, rent: 4 },
  { cell: 20, color: 'laut', price: 17, rent: 4 },
  { cell: 22, color: 'plum', price: 18, rent: 5 },
  { cell: 24, color: 'plum', price: 20, rent: 5 },
  { cell: 25, color: 'plum', price: 22, rent: 6 },
  { cell: 27, color: 'plum', price: 24, rent: 6 },
];
// -1 for a cell without a stall.
export const stallAt = (cell: number) => stalls.findIndex((stall) => stall.cell === cell);

export const surprises: Surprise[] = [
  'sales',
  'change',
  'cart',
  'roof',
  'gate',
  'group',
  'rain',
  'pool',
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
    stalls: stalls.map(() => ({ owner: null, level: 0 })),
    shouts: seats.map(() => true),
    soaked: seats.map(() => 0),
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
  stalls: market.stalls.map((stall) => ({ ...stall })),
  shouts: [...market.shouts],
  soaked: [...market.soaked],
  offersLeft: [...market.offersLeft],
  ledger: [...market.ledger],
});

const coinsOf = (market: Market, seat: Seat) => market.coins[seat] ?? 0;
const levelOf = (market: Market, stall: number) => market.stalls[stall]?.level ?? 0;
const ownerOf = (market: Market, stall: number) => market.stalls[stall]?.owner ?? null;

export const buildingCost = (stall: number) => Math.ceil((stalls[stall]?.price ?? 0) / 2);
export const valueOf = (market: Market, stall: number) =>
  (stalls[stall]?.price ?? 0) + levelOf(market, stall) * buildingCost(stall);
// What the market gives for a stall when its owner is short of coins.
export const salePrice = (market: Market, stall: number) => Math.floor(valueOf(market, stall) / 2);

export const stallsOf = (market: Market, seat: Seat) =>
  market.stalls.flatMap(({ owner }, stall) => (owner === seat ? [stall] : []));

export const worthOf = (market: Market, seat: Seat) =>
  stallsOf(market, seat).reduce(
    (sum, stall) => sum + valueOf(market, stall),
    coinsOf(market, seat),
  );

const ownedInColor = (market: Market, seat: Seat, stall: number) =>
  stallsOf(market, seat).filter((own) => stalls[own]?.color === stalls[stall]?.color).length;

// 0 for a stall without an owner.
export function rentOf(market: Market, stall: number): number {
  const owner = ownerOf(market, stall);
  if (owner === null) return 0;
  const inColor = ownedInColor(market, owner, stall);
  return (stalls[stall]?.rent ?? 0) * inColor * (1 + levelOf(market, stall));
}

// The rent of all stalls of a player together.
export const incomeOf = (market: Market, seat: Seat) =>
  stallsOf(market, seat).reduce((sum, stall) => sum + rentOf(market, stall), 0);

// Compared from left to right, lower is better: worth, then coins, then going later.
export const marketOrder = (market: Market, seat: Seat) => [
  -worthOf(market, seat),
  -coinsOf(market, seat),
  -market.seats.indexOf(seat),
];

const canBuild = (market: Market, seat: Seat, stall: number) =>
  levelOf(market, stall) < topLevel &&
  ownedInColor(market, seat, stall) >= 2 &&
  coinsOf(market, seat) >= buildingCost(stall);

// A swap is one stall for one stall, both without buildings. The difference in price is settled
// in coins: below zero means that the player who offers gets it.
export const swapDue = (give: number, take: number) =>
  (stalls[take]?.price ?? 0) - (stalls[give]?.price ?? 0);

// How much more rent both players would get from a swap.
export function swapGains(market: Market, { give, take }: { give: number; take: number }) {
  const [from, to] = [ownerOf(market, give), ownerOf(market, take)];
  const after = copyMarket(market);
  after.stalls[give] = { owner: to, level: 0 };
  after.stalls[take] = { owner: from, level: 0 };
  const gain = (seat: Seat | null) =>
    seat === null ? 0 : incomeOf(after, seat) - incomeOf(market, seat);
  return { from: gain(from), to: gain(to) };
}

function swapsFor(market: Market, seat: Seat): Action[] {
  if ((market.offersLeft[seat] ?? 0) === 0) return [];
  const isBare = (stall: number) => levelOf(market, stall) === 0;
  const own = stallsOf(market, seat).filter(isBare);
  return market.stalls.flatMap(({ owner }, take) => {
    if (owner === null || owner === seat || !isBare(take)) return [];
    return own
      .filter((give) => {
        const due = swapDue(give, take);
        return coinsOf(market, seat) >= due && coinsOf(market, owner) >= -due;
      })
      .map((give): Action => ({ type: 'offerSwap', give, take }));
  });
}

// A ride never ends at a rival's stall, so nobody can choose to pay a friend rent.
function ridesFor(market: Market, seat: Seat): Action[] {
  const from = market.cells[seat] ?? 0;
  return Array.from({ length: longestRide }, (_, index) => index + 1)
    .filter((steps) => {
      const owner = ownerOf(market, stallAt((from + steps) % cellCount));
      return owner === null || owner === seat;
    })
    .map((steps): Action => ({ type: 'ride', steps }));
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
    case 'ride':
      return [...ridesFor(market, seat), { type: 'pass' }];
    case 'debt':
      return stallsOf(market, seat).map((stall) => ({ type: 'sell', stall }));
    case 'closing': {
      const builds = stallsOf(market, seat)
        .filter((stall) => canBuild(market, seat, stall))
        .map((stall): Action => ({ type: 'build', stall }));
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

function cheapestStall(market: Market, seat: Seat): number | undefined {
  const [cheapest] = stallsOf(market, seat).sort(
    (one, other) => rentOf(market, one) - rentOf(market, other),
  );
  return cheapest;
}

// What the server does for a player who is out of time.
export function idleMove(market: Market, phase: Phase, seat: Seat): Action {
  switch (phase) {
    case 'buy':
    case 'ride':
      return { type: 'pass' };
    case 'rent':
      return { type: 'payRent', siji: false };
    case 'debt':
      return { type: 'sell', stall: cheapestStall(market, seat) ?? -1 };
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
    case 'ride':
      return walk(deal, action.steps);
    case 'sell':
      return sell(deal, action.stall);
    case 'build':
      return build(deal, action.stall);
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
  const soaked = market.soaked[seat] ?? 0;
  if (soaked > 0) {
    events.push({ type: 'rolledDice', seat, dice });
    market.soaked[seat] = double ? 0 : soaked - 1;
    if (double) return walk(deal, steps);
    if (soaked > 1) return close(deal);
    return charge(deal, { amount: shelterFee, to: null, reason: 'rain' });
  }
  market.doubles = double ? market.doubles + 1 : 0;
  const third = market.doubles === mostDoubles;
  events.push({ type: 'rolledDice', seat, dice, ...(third && { third }) });
  if (third) return getSoaked(deal);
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

// Straight to the shelter, without passing the gate.
function getSoaked(deal: Deal): Next {
  const { market, seat, events } = deal;
  market.cells[seat] = rainCell;
  market.soaked[seat] = soakedTurns;
  events.push({ type: 'soaked', seat });
  return landed(deal);
}

function land(deal: Deal): Next {
  const { market, seat, events } = deal;
  const cell = market.cells[seat] ?? 0;
  switch (cellKind(cell)) {
    case 'stall':
      return visit(deal, stallAt(cell));
    case 'card':
      return takeSurprise(deal);
    case 'security':
      return charge(deal, { amount: securityFee, to: null, reason: 'security' });
    case 'ride':
      return ridesFor(market, seat).length > 0 ? 'ride' : landed(deal);
    case 'rest':
      if (!market.shouts[seat]) events.push({ type: 'regained', seat });
      market.shouts[seat] = true;
      return landed(deal);
    case 'guard':
      return getSoaked(deal);
    default:
      return landed(deal);
  }
}

function visit(deal: Deal, stall: number): Next {
  const { market, seat } = deal;
  const owner = ownerOf(market, stall);
  if (owner === seat) return landed(deal);
  if (owner === null) {
    return coinsOf(market, seat) >= (stalls[stall]?.price ?? 0) ? 'buy' : landed(deal);
  }
  return market.shouts[seat] ? 'rent' : payRent(deal, false);
}

// The cell is dealt with: another roll after a double, or the last choice of the turn.
function landed(deal: Deal): Next {
  const { market, seat } = deal;
  if (market.doubles > 0 && market.soaked[seat] === 0) return 'turn';
  return close(deal);
}

const close = ({ market, seat }: Deal): Next =>
  marketMoves(market, 'closing', seat).length > 1 ? 'closing' : null;

const currentStall = ({ market, seat }: Deal) => stallAt(market.cells[seat] ?? 0);

function rentDebt(deal: Deal): Debt {
  const stall = currentStall(deal);
  return {
    amount: rentOf(deal.market, stall),
    to: ownerOf(deal.market, stall),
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

// A player without enough coins sells stalls first. With nothing left to sell, the rest of the
// debt is forgiven.
function charge(deal: Deal, debt: Debt): Next {
  const { market, seat } = deal;
  if (coinsOf(market, seat) < debt.amount && stallsOf(market, seat).length > 0) {
    market.debt = debt;
    return 'debt';
  }
  settle(deal, debt);
  // The way out of the rain was paid, and the dice still count.
  if (debt.reason === 'rain') {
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

function sellStall(deal: Deal, stall: number): void {
  const { market, seat, events } = deal;
  const price = salePrice(market, stall);
  market.stalls[stall] = { owner: null, level: 0 };
  events.push({ type: 'sold', seat, stall });
  pay(deal, null, seat, price, 'sale');
}

function sell(deal: Deal, stall: number): Next {
  sellStall(deal, stall);
  const { debt } = deal.market;
  return debt ? charge(deal, debt) : landed(deal);
}

function takeSurprise(deal: Deal): Next {
  const { market, seat, rivals, rngState, events } = deal;
  const card = surprises[randomInt(rngState, surprises.length)] ?? 'sales';
  market.card = card;
  events.push({ type: 'surprised', seat, card });
  switch (card) {
    case 'sales':
      pay(deal, null, seat, 8, 'card');
      return landed(deal);
    case 'change':
      pay(deal, null, seat, 5, 'card');
      return landed(deal);
    case 'cart':
      return charge(deal, { amount: 6, to: null, reason: 'card' });
    case 'roof': {
      const levels = stallsOf(market, seat).reduce((sum, own) => sum + levelOf(market, own), 0);
      return charge(deal, { amount: 2 * levels, to: null, reason: 'card' });
    }
    case 'gate':
      return walk(deal, cellCount - (market.cells[seat] ?? 0));
    case 'group':
      return walk(deal, 3);
    case 'rain':
      return getSoaked(deal);
    case 'pool':
      for (const rival of rivals) {
        pay(deal, rival, seat, Math.min(3, coinsOf(market, rival)), 'card');
      }
      return landed(deal);
  }
}

function buy(deal: Deal): Next {
  const { market, seat, events } = deal;
  const stall = currentStall(deal);
  market.stalls[stall] = { owner: seat, level: 0 };
  events.push({ type: 'bought', seat, stall });
  pay(deal, seat, null, stalls[stall]?.price ?? 0, 'purchase');
  return landed(deal);
}

function build(deal: Deal, stall: number): Next {
  const { market, seat, events } = deal;
  const level = levelOf(market, stall) + 1;
  market.stalls[stall] = { owner: seat, level };
  events.push({ type: 'built', seat, stall, level });
  pay(deal, seat, null, buildingCost(stall), 'building');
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
  market.stalls[give] = { owner: seat, level: 0 };
  market.stalls[take] = { owner: from, level: 0 };
  if (due > 0) pay(deal, from, seat, due, 'swap');
  else pay(deal, seat, from, -due, 'swap');
  return null;
}

// Nobody leaves to get out of paying: what this player owes is paid first, from the sale of their
// stalls if need be. The stalls they still have go back to the market, never to another player.
// `phase`: what the market waits for from this player, or null when it waits for someone else.
export function leaveMarket(deal: Deal, phase: Phase | null): void {
  const { market, seat } = deal;
  const debt = phase === 'debt' ? market.debt : null;
  const owes = phase === 'rent' ? rentDebt(deal) : debt;
  if (owes) {
    let stall = cheapestStall(market, seat);
    while (stall !== undefined && coinsOf(market, seat) < owes.amount) {
      sellStall(deal, stall);
      stall = cheapestStall(market, seat);
    }
    settle(deal, owes);
  }
  for (const stall of stallsOf(market, seat)) market.stalls[stall] = { owner: null, level: 0 };
}

// Does the player on turn still have to pay `seat`?
export function isOwed(market: Market, phase: Phase, onTurn: Seat, seat: Seat): boolean {
  if (phase === 'debt') return market.debt?.to === seat;
  return phase === 'rent' && ownerOf(market, stallAt(market.cells[onTurn] ?? 0)) === seat;
}

// The player who was owed this has left, so there is nobody to pay. The stall is for sale again.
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
