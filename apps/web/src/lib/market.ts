import {
  cellCount,
  cellKind,
  rentOf,
  stallAt,
  stalls,
  valueOf,
  worthOf,
  type GameEvent,
  type Market,
  type Payment,
  type Seat,
} from '@siji/engine';
import { strings } from '../strings';

const text = strings.trading;

// The board is a square with its cells along the edge, clockwise from the bottom left corner.
// Rows and columns count from 1.
export const marketSide = cellCount / 4 + 1;
const last = marketSide - 1;

export function cellPlace(cell: number): { row: number; column: number } {
  const along = cell % last;
  switch (Math.floor(cell / last)) {
    case 0:
      return { row: marketSide - along, column: 1 };
    case 1:
      return { row: 1, column: 1 + along };
    case 2:
      return { row: 1 + along, column: marketSide };
    default:
      return { row: marketSide, column: marketSide - along };
  }
}

export const stallName = (stall: number) => text.stalls[stall] ?? '';

export function cellName(cell: number): string {
  const kind = cellKind(cell);
  return kind === 'stall' ? stallName(stallAt(cell)) : text.cells[kind].name;
}

// Everything there is to know about a cell, in a line or two.
export function cellNote(market: Market, cell: number, who: (seat: Seat) => string): string {
  const kind = cellKind(cell);
  if (kind !== 'stall') return text.cells[kind].note;
  const stall = stallAt(cell);
  const { owner = null, level = 0 } = market.stalls[stall] ?? {};
  const { price = 0, rent = 0 } = stalls[stall] ?? {};
  if (owner === null) return text.free(price, rent);
  return text.owned(who(owner), level, rentOf(market, stall), valueOf(market, stall));
}

// What a player has: coins, and everything together.
export const wealthOf = (market: Market, seat: Seat) => {
  const coins = market.coins[seat] ?? 0;
  const worth = worthOf(market, seat);
  return { coins, stalls: worth - coins, worth };
};

type Who = (seat: Seat) => string;

// One sentence for an update at the market, or null when nothing happened there. An update is
// always about one player: everything they did, or had to do, in order.
export function newsOf(events: GameEvent[], who: Who): string | null {
  const lastWalk = events.findLast((event) => event.type === 'walked');
  const parts = events.flatMap((event) => {
    if (event.type === 'walked' && event !== lastWalk) return [];
    const part = partOf(event, who);
    return part === null ? [] : [part];
  });
  const [first] = parts;
  if (!first) return null;
  return `${who(first.seat)} ${parts.map((part) => part.text).join(', ')}`;
}

type Part = { seat: Seat; text: string };

function partOf(event: GameEvent, who: Who): Part | null {
  const say = (seat: Seat, words: string): Part => ({ seat, text: words });
  const news = text.news;
  switch (event.type) {
    case 'rolledDice':
      return say(event.seat, event.third ? news.third : news.rolled(...event.dice));
    case 'walked':
      return say(event.seat, news.walked(cellName(event.to)));
    case 'soaked':
      return say(event.seat, news.soaked);
    case 'surprised':
      return say(event.seat, news.surprised(text.surprises[event.card]));
    case 'haggled':
      return say(event.seat, news.haggled(event.rent));
    case 'regained':
      return say(event.seat, news.regained);
    case 'bought':
      return say(event.seat, news.bought(stallName(event.stall)));
    case 'sold':
      return say(event.seat, news.sold(stallName(event.stall)));
    case 'built':
      return say(event.seat, news.built(stallName(event.stall), event.level));
    case 'offered':
      return say(event.from, news.offered(stallName(event.give), stallName(event.take)));
    case 'answered':
      return say(event.seat, event.accept ? news.accepted : news.declined);
    case 'forgiven':
      return say(event.seat, news.forgiven(event.amount));
    case 'paid':
      return paidPart(event, who);
    default:
      return null;
  }
}

// The other payments go with something that is told already.
function paidPart({ from, to, amount, reason }: Payment, who: Who): Part | null {
  const { news } = text;
  if (reason === 'gate' && to !== null) return { seat: to, text: news.gate(amount) };
  if (from === null) return null;
  if (reason === 'rent') {
    return { seat: from, text: news.rent(amount, to === null ? '' : who(to)) };
  }
  if (reason === 'security') return { seat: from, text: news.security(amount) };
  return reason === 'rain' ? { seat: from, text: news.rain(amount) } : null;
}
