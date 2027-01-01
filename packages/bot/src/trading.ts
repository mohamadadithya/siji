import {
  buildingCost,
  cellCount,
  cellKind,
  gateCoins,
  idleMove,
  incomeOf,
  marketMoves,
  rentOf,
  securityFee,
  stallAt,
  stalls,
  swapGains,
  type Action,
  type Market,
  type PlayerView,
  type Seat,
} from '@siji/engine';
import { best, pickOne, type Random } from './random';

const roll: Action = { type: 'roll' };

// Any move, but offers are rare: there are so many that they would be all it does.
export function easyTradingMove({ market, phase, seat }: PlayerView, random: Random): Action {
  if (!market) return roll;
  const moves = marketMoves(market, phase, seat);
  if (phase !== 'closing') return pickOne(moves, random) ?? roll;
  const offers = moves.filter(({ type }) => type === 'offerSwap');
  const others = moves.filter(({ type }) => type !== 'offerSwap');
  const chosen = offers.length > 0 && random() < 0.1 ? offers : others;
  return pickOne(chosen, random) ?? { type: 'endTurn' };
}

// The coins a good player keeps for the next rent, and the rent that is worth a "Siji!".
const reserve = 6;
const dearRent = 6;

export function hardTradingMove({ market, phase, seat }: PlayerView, random: Random): Action {
  if (!market) return roll;
  const here = stallAt(market.cells[seat] ?? 0);
  switch (phase) {
    case 'buy':
      return { type: wants(market, seat, here) ? 'buy' : 'pass' };
    case 'rent':
      return { type: 'payRent', siji: rentOf(market, here) >= dearRent };
    case 'ride':
      return bestRide(market, seat);
    case 'debt':
      return cheapestSale(market, seat);
    case 'closing':
      return closingMove(market, seat, random);
    case 'offer': {
      const gains = market.offer && swapGains(market, market.offer);
      return { type: 'answerSwap', accept: gains !== null && isFair(gains.to, gains.from) };
    }
    default:
      return idleMove(market, phase, seat);
  }
}

// The same measure for everyone, so bots do not favor each other.
const isFair = (mine: number, theirs: number) => mine > 0 && theirs <= 1.5 * mine;

const coinsOf = (market: Market, seat: Seat) => market.coins[seat] ?? 0;

function incomeWith(market: Market, seat: Seat, stall: number, owner: Seat | null, level: number) {
  const changed = market.stalls.map((one, index) => (index === stall ? { owner, level } : one));
  return incomeOf({ ...market, stalls: changed }, seat);
}

// How much more rent this player gets with the stall. More for a color they already have.
const rentGain = (market: Market, seat: Seat, stall: number) =>
  incomeWith(market, seat, stall, seat, 0) - incomeOf(market, seat);

// A second stall in a color is worth the last coins.
function wants(market: Market, seat: Seat, stall: number): boolean {
  const { price = Infinity, rent = 0 } = stalls[stall] ?? {};
  const left = coinsOf(market, seat) - price;
  return left >= (rentGain(market, seat, stall) > rent ? 0 : reserve);
}

// In coins, about what a stop is good for.
function stopValue(market: Market, seat: Seat, cell: number): number {
  const stall = stallAt(cell);
  if (stall !== -1) {
    const free = market.stalls[stall]?.owner === null;
    return free && wants(market, seat, stall) ? rentGain(market, seat, stall) : 0;
  }
  if (cellKind(cell) === 'security') return -securityFee;
  return cellKind(cell) === 'rest' && !market.shouts[seat] ? dearRent : 0;
}

function bestRide(market: Market, seat: Seat): Action {
  const from = market.cells[seat] ?? 0;
  const valueOf = (move: Action) => {
    if (move.type !== 'ride') return 0;
    const to = from + move.steps;
    return stopValue(market, seat, to % cellCount) + (to >= cellCount ? gateCoins : 0);
  };
  const moves = marketMoves(market, 'ride', seat);
  const ride = best(moves, valueOf);
  return ride && valueOf(ride) > 0 ? ride : { type: 'pass' };
}

// The stall whose rent is missed the least.
const cheapestSale = (market: Market, seat: Seat): Action =>
  best(marketMoves(market, 'debt', seat), (move) =>
    move.type === 'sell' ? incomeWith(market, seat, move.stall, null, 0) : 0,
  ) ?? idleMove(market, 'debt', seat);

// A fair swap half of the time, so one that is refused again and again does not keep it from
// building. Otherwise the building that brings the most rent for its coins.
function closingMove(market: Market, seat: Seat, random: Random): Action {
  const moves = marketMoves(market, 'closing', seat);
  const swaps = moves.flatMap((move) => {
    if (move.type !== 'offerSwap') return [];
    const { from: mine, to: theirs } = swapGains(market, move);
    return isFair(mine, theirs) && isFair(theirs, mine) ? [{ move, mine }] : [];
  });
  const swap = best(swaps, ({ mine }) => mine);
  if (swap && random() < 0.5) return swap.move;
  const builds = moves
    .flatMap((move) => (move.type === 'build' ? [move] : []))
    .filter(({ stall }) => coinsOf(market, seat) - buildingCost(stall) >= reserve);
  const buildValue = (stall: number) => {
    const level = (market.stalls[stall]?.level ?? 0) + 1;
    return rentOf(market, stall) / level / buildingCost(stall);
  };
  return best(builds, ({ stall }) => buildValue(stall)) ?? { type: 'endTurn' };
}
