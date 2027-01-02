import {
  armLengths,
  cellCount,
  copyRace,
  homeSteps,
  inCart,
  moveInRace,
  raceMoves,
  startMarket,
  type GameEvent,
  type Market,
  type PaymentReason,
  type Race,
  type Rules,
  type Seat,
} from '@siji/engine';
import { strings } from '../strings';
import type { Roll } from './game-client.svelte';

// The short example match of each game in "Cara main". A card is written "suit-face", which is
// also what it is known by while it moves, so no two cards in a demo are the same.
export type DemoSpot = { card: string; matched?: string[]; tea?: number };
export type DemoScene = {
  turn: 'me' | 'rival';
  table: DemoSpot[];
  hand: string[];
  rivalHand?: number; // face down
  rivalCards?: string[]; // face up
  tea?: { me: number; rival: number };
  focus?: string[]; // what the caption is about
  shout?: boolean; // by the player whose turn it is
  sum?: string;
  won?: boolean;
};

const on = (card: string, tea?: number): DemoSpot => ({ card, tea });
const sums = strings.howToPlay.demo.sums;

const siji: DemoScene[] = [
  {
    turn: 'me',
    table: [on('laut-7')],
    hand: ['laut-3', 'kunyit-8', 'kunyit-draw2'],
    rivalHand: 4,
    focus: ['laut-7', 'laut-3'],
  },
  { turn: 'me', table: [on('laut-3')], hand: ['kunyit-8', 'kunyit-draw2'], rivalHand: 4 },
  {
    turn: 'rival',
    table: [on('plum-3')],
    hand: ['kunyit-8', 'kunyit-draw2'],
    rivalHand: 3,
    focus: ['plum-3'],
  },
  {
    turn: 'me',
    table: [on('plum-3')],
    hand: ['kunyit-8', 'kunyit-draw2', 'kunyit-3'],
    rivalHand: 3,
    focus: ['kunyit-3'],
  },
  { turn: 'me', table: [on('kunyit-3')], hand: ['kunyit-8', 'kunyit-draw2'], rivalHand: 3 },
  { turn: 'rival', table: [on('kunyit-5')], hand: ['kunyit-8', 'kunyit-draw2'], rivalHand: 2 },
  {
    turn: 'me',
    table: [on('kunyit-draw2')],
    hand: ['kunyit-8'],
    rivalHand: 4,
    focus: ['kunyit-draw2'],
  },
  { turn: 'me', table: [on('kunyit-draw2')], hand: ['kunyit-8'], rivalHand: 4, shout: true },
  { turn: 'me', table: [on('kunyit-8')], hand: [], rivalHand: 4, won: true },
];

const ngitung: DemoScene[] = [
  {
    turn: 'me',
    table: [on('laut-7'), on('koral-5')],
    hand: ['plum-7', 'kunyit-4', 'plum-1', 'koral-9'],
    rivalHand: 4,
    focus: ['laut-7', 'plum-7'],
  },
  {
    turn: 'me',
    table: [{ card: 'laut-7', matched: ['plum-7'] }, on('koral-5')],
    hand: ['kunyit-4', 'plum-1', 'koral-9'],
    rivalHand: 4,
    focus: ['koral-5', 'kunyit-4', 'plum-1'],
    sum: sums.pair,
  },
  {
    turn: 'me',
    table: [
      { card: 'laut-7', matched: ['plum-7'] },
      { card: 'koral-5', matched: ['kunyit-4', 'plum-1'] },
    ],
    hand: ['koral-9'],
    rivalHand: 4,
    shout: true,
  },
  {
    turn: 'rival',
    table: [{ card: 'plum-8', matched: ['laut-8'] }, on('kunyit-6')],
    hand: ['koral-9'],
    rivalHand: 3,
  },
  {
    turn: 'me',
    table: [on('kunyit-6'), on('plum-10')],
    hand: ['koral-9', 'laut-3'],
    rivalHand: 3,
    focus: ['laut-3'],
  },
  {
    turn: 'me',
    table: [on('kunyit-6'), on('plum-10'), on('laut-3')],
    hand: ['koral-9'],
    rivalHand: 3,
    focus: ['laut-3'],
  },
  {
    turn: 'rival',
    table: [
      { card: 'kunyit-6', matched: ['koral-6'] },
      { card: 'plum-10', matched: ['laut-10'] },
      on('laut-3'),
    ],
    hand: ['koral-9'],
    rivalHand: 1,
  },
  {
    turn: 'me',
    table: [on('laut-3'), { card: 'kunyit-9', matched: ['koral-9'] }],
    hand: [],
    rivalHand: 1,
    won: true,
  },
];

const nolak: DemoScene[] = [
  {
    turn: 'me',
    table: [on('laut-6', 1), on('koral-9', 1)],
    hand: [],
    tea: { me: 7, rival: 7 },
    focus: ['laut-6', 'koral-9'],
  },
  {
    turn: 'me',
    table: [on('laut-6', 1), on('koral-9', 2)],
    hand: [],
    tea: { me: 6, rival: 7 },
    focus: ['koral-9'],
  },
  {
    turn: 'rival',
    table: [on('laut-6', 2), on('koral-9', 2)],
    hand: [],
    tea: { me: 6, rival: 6 },
    focus: ['laut-6'],
  },
  {
    turn: 'me',
    table: [on('laut-5', 0), on('koral-9', 2)],
    hand: ['laut-6'],
    tea: { me: 8, rival: 6 },
    focus: ['laut-6'],
    sum: sums.taken,
  },
  {
    turn: 'rival',
    table: [on('laut-5', 0), on('koral-9', 3)],
    hand: ['laut-6'],
    tea: { me: 8, rival: 5 },
    focus: ['laut-5', 'laut-6'],
  },
  {
    turn: 'me',
    table: [on('plum-10', 0), on('koral-9', 3)],
    hand: ['laut-5', 'laut-6'],
    tea: { me: 8, rival: 5 },
    focus: ['laut-5', 'laut-6'],
    sum: sums.run,
  },
  {
    turn: 'me',
    table: [on('plum-10', 1), on('koral-9', 3)],
    hand: ['laut-5', 'laut-6'],
    tea: { me: 8, rival: 4 },
    shout: true,
  },
  {
    turn: 'rival',
    table: [on('plum-10', 1)],
    hand: ['laut-5', 'laut-6'],
    rivalCards: ['koral-9'],
    tea: { me: 8, rival: 7 },
    focus: ['koral-9'],
  },
  {
    turn: 'me',
    table: [on('plum-10', 1)],
    hand: ['laut-5', 'laut-6'],
    rivalCards: ['koral-9'],
    tea: { me: 8, rival: 7 },
    sum: sums.end,
    won: true,
  },
];

// The other two play on their own board.
export const demos: Record<Exclude<Rules['game'], 'sijido' | 'juragan'>, DemoScene[]> = {
  siji,
  ngitung,
  nolak,
};

// Siji-do plays on its small board. The match skips ahead between parts. A new roll
// tumbles before the pawn moves.
export type RaceScene = {
  turn: 'me' | 'rival';
  part: number;
  race: Race;
  rolled: Roll | null;
  shout?: boolean;
  won?: boolean;
};

const me: Seat = 0;
const rival: Seat = 1;
const home = homeSteps({ arm: armLengths.near });
const raceWith = (mine: number[], theirs: number[]): Race => ({
  arm: armLengths.near,
  seats: [me, rival],
  pawns: [mine, theirs].map((pawns) => pawns.map((steps) => ({ steps }))),
  die: null,
  sixes: 0,
  shouts: [true, true],
});
// By the rules of the engine, so the example cannot show a move that is not allowed.
function moved(race: Race, die: number, pawn = 0): Race {
  const next = { ...copyRace(race), die };
  const move = raceMoves(next, me).find((one) => one.pawn === pawn);
  if (!move) throw new Error('The example match makes an illegal move');
  moveInRace(next, me, move);
  return next;
}

const carts = raceWith(Array<number>(4).fill(inCart), Array<number>(4).fill(inCart));
const left = moved(carts, 6);
const ahead = moved(left, 4);
const beforeKick = raceWith([5, inCart, inCart, inCart], [24, inCart, inCart, inCart]);
const beforeStar = raceWith([8, 0, inCart, inCart], [18, inCart, inCart, inCart]);
const atStar = moved(beforeStar, 1);
atStar.shouts[me] = false;
const lastPawn = raceWith([home - 2, home, home, home], [home, home, 12, inCart]);

export const raceDemo: RaceScene[] = [
  { turn: 'me', part: 0, race: carts, rolled: null },
  { turn: 'me', part: 0, race: left, rolled: { die: 6, seat: me } },
  { turn: 'me', part: 0, race: ahead, rolled: { die: 4, seat: me } },
  { turn: 'rival', part: 0, race: ahead, rolled: { die: 3, seat: rival } },
  { turn: 'me', part: 1, race: beforeKick, rolled: null },
  { turn: 'me', part: 1, race: moved(beforeKick, 5), rolled: { die: 5, seat: me } },
  { turn: 'me', part: 2, race: beforeStar, rolled: { die: 4, seat: me } },
  { turn: 'me', part: 2, race: atStar, rolled: { die: 1, seat: me }, shout: true },
  { turn: 'me', part: 3, race: lastPawn, rolled: null },
  { turn: 'me', part: 3, race: moved(lastPawn, 2), rolled: { die: 2, seat: me }, won: true },
];

// Siji Juragan. `events`: what the board shows on the way to `market`.
export type MarketScene = {
  turn: 'me' | 'rival';
  part: number;
  market: Market;
  events: GameEvent[];
  shout?: boolean;
  won?: boolean;
};

type Holding = [property: number, owner: Seat, level?: number];
const marketWith = (
  lap: number,
  cells: [number, number],
  coins: [number, number],
  holdings: Holding[] = [],
): Market => {
  const market = startMarket([1, 2, 3, 4], [me, rival], [me, rival]);
  const properties: Market['properties'] = market.properties.map((_, property) => {
    const [, owner = null, level = 0] = holdings.find(([held]) => held === property) ?? [];
    return { owner, level, pawned: false };
  });
  return { ...market, properties, lap, cells, coins };
};
// Everything the engine does for a roll of these dice.
function rollTo(seat: Seat, dice: [number, number], from: number): GameEvent[] {
  const to = (from + dice[0] + dice[1]) % cellCount;
  return [
    { type: 'rolledDice', seat, dice },
    { type: 'walked', seat, from, to },
  ];
}
const pay = (
  from: Seat | null,
  to: Seat | null,
  amount: number,
  reason: PaymentReason,
): GameEvent => ({ type: 'paid', from, to, amount, reason });

const [aceh, palembang, magelang, bandung, airport, terminal] = [0, 2, 12, 13, 18, 19];
// The certificates they start with.
const dealt: Holding[] = [
  [airport, me],
  [terminal, me],
  [magelang, rival],
  [bandung, rival],
];
const pair: Holding[] = [...dealt, [aceh, me], [palembang, me]];
const built: Holding[] = [...dealt, [aceh, me], [palembang, me, 1]];
const late = built.map((one): Holding => (one[0] === magelang ? [magelang, rival, 2] : one));
// The rival has nothing left to pawn, and then loses it all.
const broke = marketWith(12, [25, 1], [62, 3], late);
broke.loans[rival] = 20;
for (const property of [magelang, bandung])
  broke.properties[property] = { owner: rival, level: property === magelang ? 2 : 0, pawned: true };
const over: Market = {
  ...broke,
  cells: [25, 5],
  coins: [65, 0],
  loans: [0, 0],
  properties: broke.properties.map((one) => (one.owner === rival ? { ...one, owner: me } : one)),
  fallen: [{ seat: rival, left: false }],
};

export const marketDemo: MarketScene[] = [
  { turn: 'me', part: 0, market: marketWith(1, [0, 0], [100, 106], dealt), events: [] },
  {
    turn: 'me',
    part: 0,
    market: marketWith(1, [5, 0], [100, 106], dealt),
    events: rollTo(me, [3, 2], 0),
  },
  {
    turn: 'me',
    part: 0,
    market: marketWith(1, [5, 0], [92, 106], [...dealt, [palembang, me]]),
    events: [{ type: 'bought', seat: me, property: palembang }, pay(me, null, 8, 'purchase')],
  },
  { turn: 'me', part: 1, market: marketWith(3, [1, 31], [40, 45], pair), events: [] },
  {
    turn: 'me',
    part: 1,
    market: marketWith(3, [1, 31], [36, 45], built),
    events: [
      { type: 'built', seat: me, property: palembang, level: 1 },
      pay(me, null, 4, 'building'),
    ],
  },
  {
    turn: 'rival',
    part: 1,
    market: marketWith(3, [1, 5], [44, 52], built),
    events: [...rollTo(rival, [4, 2], 31), pay(null, rival, 15, 'gate'), pay(rival, me, 8, 'rent')],
  },
  { turn: 'me', part: 2, market: marketWith(6, [17, 9], [38, 20], late), events: [] },
  {
    turn: 'me',
    part: 2,
    market: marketWith(6, [25, 9], [38, 20], late),
    events: rollTo(me, [5, 3], 17),
  },
  {
    turn: 'me',
    part: 2,
    market: marketWith(6, [25, 9], [37, 21], late),
    events: [{ type: 'haggled', seat: me, rent: 40 }, pay(me, rival, 1, 'rent')],
    shout: true,
  },
  { turn: 'rival', part: 3, market: broke, events: [] },
  {
    turn: 'rival',
    part: 3,
    market: over,
    events: [
      ...rollTo(rival, [3, 1], 1),
      pay(rival, me, 3, 'rent'),
      { type: 'bankrupt', seat: rival, to: me, amount: 5 },
    ],
    won: true,
  },
];
