import type { Rules } from '@siji/engine';
import { strings } from '../strings';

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

// shortcut: Siji-do has no guide yet; it comes with the drawings of its board.
export type GuideGame = Exclude<Rules['game'], 'sijido'>;

export const demos: Record<GuideGame, DemoScene[]> = { siji, ngitung, nolak };
