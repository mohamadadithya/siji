import {
  cellCount,
  cellKind,
  groupOf,
  rentOf,
  propertyAt,
  properties,
  topLevel,
  worthOf,
  type GameEvent,
  type Market,
  type Payment,
  type Seat,
} from '@siji/engine';
import { strings } from '../strings';

const text = strings.trading;

// The board is a square with its cells along the edge, clockwise from the bottom right corner.
// Rows and columns count from 1.
export const marketSide = cellCount / 4 + 1;
const last = marketSide - 1;

export function cellPlace(cell: number): { row: number; column: number } {
  const along = cell % last;
  switch (Math.floor(cell / last)) {
    case 0:
      return { row: marketSide, column: marketSide - along };
    case 1:
      return { row: marketSide - along, column: 1 };
    case 2:
      return { row: 1, column: 1 + along };
    default:
      return { row: 1 + along, column: marketSide };
  }
}

// Where the pictures of the two decks are.
const cellOfKind = (kind: ReturnType<typeof cellKind>) =>
  Array.from({ length: cellCount }, (_, cell) => cell).findIndex((cell) => cellKind(cell) === kind);
export const chanceCell = cellOfKind('chance');
export const fundCell = cellOfKind('fund');

export const propertyName = (property: number) => text.properties[property] ?? '';

// A house, a hotel, or the landmark by its own name.
export const buildingName = (city: number, level: number) =>
  level === topLevel
    ? (text.landmarks[city]?.name ?? '')
    : (text.stages[level] ?? '').toLowerCase();

export function cellName(cell: number): string {
  const kind = cellKind(cell);
  return kind === 'property' ? propertyName(propertyAt(cell)) : text.cells[kind].name;
}

// Everything there is to know about a cell, in a line or two.
export function cellNote(market: Market, cell: number, who: (seat: Seat) => string): string {
  const kind = cellKind(cell);
  if (kind !== 'property') return text.cells[kind].note;
  const property = propertyAt(cell);
  const { owner = null, level = 0, pawned = false } = market.properties[property] ?? {};
  const { price = 0, rent = 0 } = properties[property] ?? {};
  if (owner === null) {
    return groupOf(property) === 'utility' ? text.freeUtility(price) : text.free(price, rent);
  }
  if (pawned) return text.pawned(who(owner));
  const building = level > 0 ? buildingName(property, level) : null;
  return text.owned(who(owner), building, rentOf(market, property));
}

// What a player has: coins, and everything together.
export const wealthOf = (market: Market, seat: Seat) => {
  const coins = market.coins[seat] ?? 0;
  const worth = worthOf(market, seat);
  return { coins, properties: worth - coins, worth };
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
    case 'jailed':
      return say(event.seat, news.jailed);
    case 'surprised':
      return say(event.seat, news.surprised(text.surprises[event.card].name));
    case 'haggled':
      return say(event.seat, news.haggled(event.rent));
    case 'regained':
      return say(event.seat, news.regained);
    case 'bought':
      return say(event.seat, news.bought(propertyName(event.property)));
    case 'pawned':
      return say(event.seat, news.pawned(propertyName(event.property)));
    case 'redeemed':
      return say(event.seat, news.redeemed(propertyName(event.property)));
    case 'built':
      return say(
        event.seat,
        news.built(buildingName(event.property, event.level), propertyName(event.property)),
      );
    case 'offered':
      return say(event.from, news.offered(propertyName(event.give), propertyName(event.take)));
    case 'answered':
      return say(event.seat, event.accept ? news.accepted : news.declined);
    case 'bankrupt':
      return say(event.seat, event.to === null ? news.bankrupt : news.inherited(who(event.to)));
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
  if (reason === 'loan' && to !== null) return { seat: to, text: news.borrowed(amount) };
  if (from === null) return null;
  if (reason === 'rent') {
    return { seat: from, text: news.rent(amount, to === null ? '' : who(to)) };
  }
  if (reason === 'tax') return { seat: from, text: news.tax(amount) };
  if (reason === 'repayment') return { seat: from, text: news.repaid(amount) };
  return reason === 'bail' ? { seat: from, text: news.bail(amount) } : null;
}

// What these events did to the coins of each player, without those who end up even.
export function coinChanges(events: GameEvent[]): Map<Seat, number> {
  const changes = new Map<Seat, number>();
  const add = (seat: Seat | null, amount: number) => {
    if (seat !== null) changes.set(seat, (changes.get(seat) ?? 0) + amount);
  };
  for (const event of events) {
    if (event.type !== 'paid') continue;
    add(event.from, -event.amount);
    add(event.to, event.amount);
  }
  return new Map([...changes].filter(([, amount]) => amount !== 0));
}
