import {
  cardPoints,
  colors,
  nextSeat,
  playableCardIds,
  type Action,
  type Card,
  type Color,
  type PlayerView,
  type Seat,
} from '@siji/engine';
import { best, pickOne, type Random } from './random';

// A +4 that may be a bluff is challenged this often: a guess, as the hand behind it is secret.
const challengeChance = 0.3;

const playable = (view: PlayerView) => {
  const ids = playableCardIds(view);
  return view.hand.filter(({ id }) => ids.includes(id));
};

const othersOf = (view: PlayerView) =>
  view.handCounts
    .map((_, seat) => seat as Seat)
    .filter((seat) => seat !== view.seat && !view.out[seat]);

const cardsOf = (view: PlayerView, seat: Seat) => view.handCounts[seat] ?? 0;

export function easySijiMove(view: PlayerView, random: Random): Action {
  const card = pickOne(playable(view), random);
  if (!card) return withoutCard(view, random() < 0.5);
  const color = pickOne(colors, random) ?? 'koral';
  return play(card, color, pickOne(othersOf(view), random));
}

export function hardSijiMove(view: PlayerView, random: Random): Action {
  const card = best(playable(view), (one) => valueOf(view, one));
  if (!card) return withoutCard(view, random() < challengeChance);
  const target = best(othersOf(view), (seat) => -cardsOf(view, seat));
  return play(card, mostHeld(without(view.hand, card)), target);
}

function play(card: Card, color: Color, target: Seat | undefined): Action {
  const swaps = card.face.kind === 'number' && card.face.value === 7;
  return {
    type: 'play',
    cardId: card.id,
    ...(card.color === null ? { color } : {}),
    ...(swaps && target !== undefined ? { target } : {}),
  };
}

function withoutCard(view: PlayerView, doubts: boolean): Action {
  if (view.phase === 'drawn') return { type: 'keep' };
  if (view.phase !== 'respond') return { type: 'draw' };
  return { type: view.pending?.canChallenge && doubts ? 'challenge' : 'accept' };
}

const without = (hand: Card[], card: Card) => hand.filter(({ id }) => id !== card.id);
const inColor = (hand: Card[], color: Color) => hand.filter((card) => card.color === color).length;
const mostHeld = (hand: Card[]) => best(colors, (color) => inColor(hand, color)) ?? 'koral';

// What playing this card is worth. It keeps a color to go on with, holds on to the wild cards,
// gets rid of points, and saves its hits for a next player who is nearly out of cards.
function valueOf(view: PlayerView, card: Card): number {
  const rest = without(view.hand, card);
  if (rest.length === 0) return 100;
  const next = cardsOf(view, nextSeat(view, view.seat));
  const danger = next <= 2 ? 8 : 0;
  const color = card.color ?? mostHeld(rest);
  const base = inColor(rest, color) + cardPoints(card) / 20;
  switch (card.face.kind) {
    case 'number':
      return base + swapValue(view, card.face.value, rest.length);
    case 'skip':
    case 'draw2':
      return base + 1 + danger;
    case 'reverse':
      return base + 1 + danger / 2;
    case 'wild4':
      return base - 9 + danger * 1.5;
    default:
      return base - 7;
  }
}

// With the 7-0 rule: how many cards fewer this player ends up with.
function swapValue(view: PlayerView, value: number, left: number): number {
  if (!view.rules.sevenZero) return 0;
  if (value === 7)
    return 2 * (left - Math.min(...othersOf(view).map((seat) => cardsOf(view, seat))));
  if (value !== 0) return 0;
  const direction = view.direction === 1 ? -1 : 1;
  return 2 * (left - cardsOf(view, nextSeat({ out: view.out, direction }, view.seat)));
}
