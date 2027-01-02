import {
  buildingCost,
  idleMove,
  loanStep,
  redeemPrice,
  incomeOf,
  marketMoves,
  rentFor,
  rentOf,
  propertyAt,
  properties,
  swapGains,
  type Action,
  type Market,
  type PlayerView,
  type Seat,
} from '@siji/engine';
import { best, pickOne, type Random } from './random';

const roll: Action = { type: 'roll' };
const bankMoves = new Set<Action['type']>(['borrow', 'repay', 'pawn', 'redeem']);

// Any move, but offers are rare: there are so many that they would be all it does.
export function easyTradingMove({ market, phase, seat }: PlayerView, random: Random): Action {
  if (!market) return roll;
  const moves = marketMoves(market, phase, seat);
  // It only goes to the bank when it has to, or to get a property back.
  if (phase === 'debt') return pickOne(moves, random) ?? roll;
  if (phase === 'turn') {
    return (
      pickOne(
        moves.filter(({ type }) => type === 'redeem'),
        random,
      ) ?? roll
    );
  }
  const own = moves.filter(({ type }) => !bankMoves.has(type));
  if (phase !== 'closing') return pickOne(own, random) ?? roll;
  const offers = own.filter(({ type }) => type === 'offerSwap');
  const others = own.filter(({ type }) => type !== 'offerSwap');
  const chosen = offers.length > 0 && random() < 0.1 ? offers : others;
  return pickOne(chosen, random) ?? { type: 'endTurn' };
}

// The coins a good player keeps for the next rent, and the rent that is worth a "Siji!".
const reserve = 6;
const dearRent = 6;

export function hardTradingMove({ market, phase, seat }: PlayerView, random: Random): Action {
  if (!market) return roll;
  const here = propertyAt(market.cells[seat] ?? 0);
  switch (phase) {
    case 'turn':
      return payBack(market, seat) ?? roll;
    case 'buy':
      return buyingMove(market, seat, here);
    case 'rent':
      return { type: 'payRent', siji: rentOf(market, here) >= dearRent };
    case 'debt':
      return cheapestCredit(market, seat);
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

function incomeWith(
  market: Market,
  seat: Seat,
  property: number,
  owner: Seat | null,
  level: number,
) {
  const changed = market.properties.map((one, index) =>
    index === property ? { owner, level, pawned: false } : one,
  );
  return incomeOf({ ...market, properties: changed }, seat);
}

// How much more rent this player gets with the property. More for a group they already have.
const rentGain = (market: Market, seat: Seat, property: number) =>
  incomeWith(market, seat, property, seat, 0) - incomeOf(market, seat);

// A second property in a group is worth the last coins, and a loan.
function buyingMove(market: Market, seat: Seat, property: number): Action {
  const { price = Infinity } = properties[property] ?? {};
  const left = coinsOf(market, seat) - price;
  const isPair = rentGain(market, seat, property) > rentFor(property, 1);
  if (left >= (isPair ? 0 : reserve)) return { type: 'buy' };
  const canBorrow = marketMoves(market, 'buy', seat).some(({ type }) => type === 'borrow');
  return { type: isPair && canBorrow && left + loanStep >= 0 ? 'borrow' : 'pass' };
}

// A loan costs less than the rent of a property, so that comes first.
const cheapestCredit = (market: Market, seat: Seat): Action =>
  best(marketMoves(market, 'debt', seat), (move) =>
    move.type === 'pawn' ? incomeWith(market, seat, move.property, null, 0) : Infinity,
  ) ?? idleMove(market, 'debt', seat);

// Before the roll, with coins to spare: the pawned property with the most rent, then the loan.
function payBack(market: Market, seat: Seat): Action | undefined {
  const moves = marketMoves(market, 'turn', seat);
  const redeems = moves
    .flatMap((move) => (move.type === 'redeem' ? [move] : []))
    .filter(({ property }) => coinsOf(market, seat) - redeemPrice(market, property) >= reserve);
  const levelOf = (property: number) => market.properties[property]?.level ?? 0;
  const dearest = best(redeems, ({ property }) =>
    incomeWith(market, seat, property, seat, levelOf(property)),
  );
  const spare = coinsOf(market, seat) - (market.loans[seat] ?? 0) - 2 * reserve;
  return dearest ?? moves.find(({ type }) => type === 'repay' && spare >= 0);
}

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
  const nextLevel = (property: number) => (market.properties[property]?.level ?? 0) + 1;
  const costOf = (property: number) => buildingCost(property, nextLevel(property));
  const builds = moves
    .flatMap((move) => (move.type === 'build' ? [move] : []))
    .filter(({ property }) => coinsOf(market, seat) - costOf(property) >= reserve);
  const buildValue = (property: number) => {
    const income = incomeWith(market, seat, property, seat, nextLevel(property));
    return (income - incomeOf(market, seat)) / costOf(property);
  };
  return best(builds, ({ property }) => buildValue(property)) ?? { type: 'endTurn' };
}
