import {
  apply,
  createGame,
  defaultRules,
  idleMove,
  marketMoves,
  rentOf,
  stallAt,
  stalls,
  stallsOf,
  worthOf,
} from '../src/index';
import type { Action, GameEvent, GameState, Market, Rules, Seat } from '../src/index';
import { randomInt } from '../src/rng';

// Simple players of Siji Juragan, to measure how much two of them gain by working together.

export type Habits = {
  reserve: number; // coins kept when buying or building
  buys: number; // how often, from 0 to 1
  builds: number;
  haggles: number; // uses "Siji!" from this rent
  swaps: boolean; // also whether others get a yes
  friend?: Seat; // helps this player to win
  feeds?: boolean; // takes every swap that is good for the friend, and keeps "Siji!" for others
  leaves?: boolean; // walks out once the friend is in front
};
export const casual: Habits = { reserve: 0, buys: 0.8, builds: 0.7, haggles: 3, swaps: true };

type Player = { market: Market; seat: Seat; habits: Habits[]; random: () => number };

function incomeOf(market: Market, seat: Seat): number {
  return stallsOf(market, seat).reduce((sum, stall) => sum + rentOf(market, stall), 0);
}

// How much more rent both players would get.
function swapGains(market: Market, { give, take }: { give: number; take: number }) {
  const from = market.stalls[give]?.owner ?? 0;
  const to = market.stalls[take]?.owner ?? 0;
  const swapped = {
    ...market,
    stalls: market.stalls.map((stall, index) => {
      if (index === give) return { ...stall, owner: to };
      return index === take ? { ...stall, owner: from } : stall;
    }),
  };
  const gain = (seat: Seat) => incomeOf(swapped, seat) - incomeOf(market, seat);
  return { from, to, mine: gain(from), theirs: gain(to) };
}

// How good a swap is for the player who offers it, or for the one of a pair who has to win. null:
// one of the two would not want it.
function swapScore({ market, habits }: Player, swap: { give: number; take: number }) {
  const { from, to, mine, theirs } = swapGains(market, swap);
  if (!habits[from]?.swaps || !habits[to]?.swaps) return null;
  if (habits[from]?.friend === to) return theirs > 0 ? theirs : null;
  if (habits[to]?.friend === from) return mine > 0 ? mine : null;
  return mine > 0 && theirs > 0 && mine <= 1.5 * theirs ? mine : null;
}

function closingMove(player: Player, mine: Habits): Action {
  const { market, seat, habits, random } = player;
  const moves = marketMoves(market, 'closing', seat);
  const swaps = moves
    .flatMap((move) => {
      if (move.type !== 'offerSwap') return [];
      const score = swapScore(player, move);
      return score === null ? [] : [{ move, score }];
    })
    .sort((one, other) => other.score - one.score);
  const [best] = swaps;
  if (best) {
    const owner = market.stalls[best.move.take]?.owner;
    const isPair = mine.friend === owner || habits[owner ?? 0]?.friend === seat;
    if (isPair || random() < 0.5) return best.move;
  }
  const gainOf = (stall: number) => rentOf(market, stall) / (stalls[stall]?.price ?? 1);
  const builds = moves
    .flatMap((move) => (move.type === 'build' ? [move] : []))
    .filter(({ stall }) => {
      const cost = Math.ceil((stalls[stall]?.price ?? 0) / 2);
      return (market.coins[seat] ?? 0) >= cost + mine.reserve;
    })
    .sort((one, other) => gainOf(other.stall) - gainOf(one.stall));
  const [build] = builds;
  return build && random() < mine.builds ? build : { type: 'endTurn' };
}

function moveOf(state: GameState, player: Player): Action {
  const { market, seat, habits, random } = player;
  const mine = habits[seat] ?? casual;
  const cell = market.cells[seat] ?? 0;
  const affords = (stall: number) =>
    (market.coins[seat] ?? 0) >= (stalls[stall]?.price ?? Infinity) + mine.reserve;
  switch (state.phase) {
    case 'buy':
      return { type: affords(stallAt(cell)) && random() < mine.buys ? 'buy' : 'pass' };
    case 'rent': {
      const stall = stallAt(cell);
      const isFriend = mine.feeds && market.stalls[stall]?.owner === mine.friend;
      return { type: 'payRent', siji: rentOf(market, stall) >= mine.haggles && !isFriend };
    }
    case 'ride': {
      const rides = marketMoves(market, 'ride', seat).filter((move) => {
        if (move.type !== 'ride') return false;
        const stall = stallAt((cell + move.steps) % 28);
        return stall !== -1 && market.stalls[stall]?.owner === null && affords(stall);
      });
      return rides.at(-1) ?? { type: 'pass' };
    }
    case 'closing':
      return closingMove(player, mine);
    case 'offer': {
      const accept = market.offer !== null && swapScore(player, market.offer) !== null;
      return { type: 'answerSwap', accept };
    }
    default:
      return idleMove(market, state.phase, seat);
  }
}

const leads = (market: Market, seat: Seat) =>
  market.seats.every((other) => worthOf(market, other) <= worthOf(market, seat));

// Plays one match, and returns how it ended. `onEvents` sees everything that happens.
export function playMarket(
  habits: Habits[],
  seed: number,
  laps: Rules['laps'] = 15,
  onEvents?: (events: GameEvent[], market: Market) => void,
): GameState {
  const rngState = [1, 2, 3, 4].map((salt) => Math.imul(seed + 1, 2654435761 * salt) >>> 0);
  const own = rngState.map((value) => ~value >>> 0);
  const random = () => randomInt(own, 1_000_000) / 1_000_000;
  const rules = { ...defaultRules, game: 'juragan', laps } as const;
  let state = createGame(rules, rngState, habits.length);
  const act = (seat: Seat, action: Action) => {
    const result = apply(state, seat, action);
    if (!result.ok) throw new Error(`${action.type} refused in ${state.phase}: ${result.code}`);
    state = result.state;
    if (state.market) onEvents?.(result.events, state.market);
  };
  act(0, { type: 'nextRound' });
  while (state.phase !== 'matchOver') {
    const { market, turn: seat } = state;
    if (!market) throw new Error('expected a market');
    const mine = habits[seat];
    const isStart = state.phase === 'turn' && market.doubles === 0 && market.lap > 3;
    if (isStart && mine?.leaves && mine.friend !== undefined && leads(market, mine.friend)) {
      act(seat, { type: 'forfeit' });
    } else act(seat, moveOf(state, { market, seat, habits, random }));
  }
  return state;
}
