import {
  effectOf,
  nextSeat,
  type Action,
  type Card,
  type Plate,
  type PlayerView,
  type Seat,
} from '@siji/engine';
import { best, pickOne, type Random } from './random';

const take = (plate: Plate | undefined): Action => ({ type: 'take', cardId: plate?.card.id ?? '' });
const refuse = (plate: Plate | undefined): Action => ({
  type: 'refuse',
  cardId: plate?.card.id ?? '',
});

const takenBy = (view: PlayerView, seat: Seat) => view.taken[seat] ?? [];
const valueOf = ({ face }: Card) => (face.kind === 'number' ? face.value : 0);

// Takes what is cheap at first sight.
export function easyRefusingMove(view: PlayerView, random: Random): Action {
  const mine = takenBy(view, view.seat);
  const cheapest = best(view.plates, (plate) => -effectOf(mine, plate));
  const mustTake = view.forced || (view.tea[view.seat] ?? 0) === 0;
  if (mustTake) {
    return !view.shouted[view.seat] && random() < 0.3 ? { type: 'force' } : take(cheapest);
  }
  const limit = 1 + Math.floor(random() * 4);
  if (cheapest && effectOf(mine, cheapest) <= limit) return take(cheapest);
  if (!view.shouted[view.seat] && random() < 0.05) return { type: 'force' };
  return refuse(pickOne(view.plates, random));
}

type Weights = {
  takeBelow: number; // take a plate that makes this player at most this much fuller
  link: number; // what a neighbor that can still come is worth
  lowTea: number; // with this much tea or less,
  whenLow: number; // take a little more
  greed: number; // leave a plate this good to gather more tea,
  rivalWants: number; // unless it is worth this much to someone else
  shoutAbove: number; // "Siji!" when both plates are worse than this,
  shoutHurts: number; // and cost the next player more than this
  answerAbove: number; // answer a "Siji!" when both plates are worse than this
};

// Found by letting bots with random changes play the best so far, thousands of matches each.
const againstOne: Weights = {
  takeBelow: 2.8,
  link: 2.3,
  lowTea: 0,
  whenLow: 0,
  greed: 2.9,
  rivalWants: 3,
  shoutAbove: 7.7,
  shoutHurts: 7,
  answerAbove: 0.2,
};
const againstMore: Weights = {
  takeBelow: 2.6,
  link: 2.3,
  lowTea: 3,
  whenLow: 0.3,
  greed: 2.5,
  rivalWants: 4.7,
  shoutAbove: 1.8,
  shoutHurts: 6.4,
  answerAbove: 5.4,
};

export function hardRefusingMove(view: PlayerView): Action {
  const me = view.seat;
  const weights = view.out.filter((out) => !out).length === 2 ? againstOne : againstMore;
  const mine = takenBy(view, me);
  const tea = view.tea[me] ?? 0;
  const seen = new Set(
    [...view.plates.map(({ card }) => card), ...view.taken.flat()].map(
      (card) => `${card.color} ${valueOf(card)}`,
    ),
  );
  // A lower neighbor makes this card free; a higher one will be free itself.
  const linkOf = (card: Card) => {
    const value = valueOf(card);
    const lower = value > 1 && !seen.has(`${card.color} ${value - 1}`) ? 1 : 0;
    const higher = value < 10 && !seen.has(`${card.color} ${value + 1}`) ? value / 10 : 0;
    return weights.link * (lower + higher);
  };
  const cost = (plate: Plate) => effectOf(mine, plate) - linkOf(plate.card);
  const cheapest = best(view.plates, (plate) => -cost(plate));
  if (!cheapest) return take(cheapest);
  const lowest = cost(cheapest);
  const canShout = !view.shouted[me];

  if (view.forced || tea === 0) {
    return canShout && lowest > weights.answerAbove ? { type: 'force' } : take(cheapest);
  }
  const limit = weights.takeBelow + (tea <= weights.lowTea ? weights.whenLow : 0);
  if (lowest <= limit) {
    const waits =
      lowest <= weights.greed && tea > weights.lowTea && !wantedByOthers(view, cheapest, weights);
    return waits ? refuse(cheapest) : take(cheapest);
  }
  const next = takenBy(view, nextSeat(view, me));
  const hurt = Math.min(...view.plates.map((plate) => effectOf(next, plate)));
  if (canShout && lowest > weights.shoutAbove && hurt > weights.shoutHurts)
    return { type: 'force' };
  return refuse(cheapest);
}

// By the time the turn comes back, about half of the others have added a tea.
function wantedByOthers(view: PlayerView, plate: Plate, { rivalWants }: Weights): boolean {
  const others = view.taken.filter((_, seat) => seat !== view.seat && !view.out[seat]);
  const gathered = (others.length + 1) / 2;
  return others.some((cards) => effectOf(cards, plate) - gathered <= rivalWants);
}
