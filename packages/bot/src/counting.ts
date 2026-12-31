import {
  cardPoints,
  matchesFor,
  sameColor,
  type Action,
  type Card,
  type Match,
  type PlayerView,
  type ShelfCard,
} from '@siji/engine';
import { best, pickOne, type Random } from './random';

export function easyCountingMove(view: PlayerView, random: Random): Action {
  if (view.phase === 'place') return place(pickOne(view.hand, random));
  const [match] = matchesFor(view.shelf, view.hand);
  return match ? { type: 'match', ...match } : withoutMatch(view);
}

export function hardCountingMove(view: PlayerView): Action {
  if (view.phase === 'place') return place(best(view.hand, placeValue));
  // The most promising matches, each played on to the end of the turn.
  const promising = matchesFor(view.shelf, view.hand)
    .map((match) => ({ match, value: matchValue(view.shelf, view.hand, match) }))
    .sort((one, other) => other.value - one.value)
    .slice(0, lookedAt);
  const chosen = best(promising, ({ match, value }) => {
    const left = after(view.shelf, view.hand, match);
    return value + restValue(left.shelf, left.hand);
  });
  return chosen ? { type: 'match', ...chosen.match } : withoutMatch(view);
}

const lookedAt = 12;

const place = (card: Card | undefined): Action => ({ type: 'place', cardId: card?.id ?? '' });

function withoutMatch(view: PlayerView): Action {
  const matched = view.shelf.some((spot) => spot.matched.length > 0);
  return { type: matched || view.drew ? 'endTurn' : 'draw' };
}

// The cards that fit almost anything stay; of the others the highest goes, as it fits the
// fewest sums and costs the most.
const placeValue = (card: Card) => (card.face.kind === 'number' ? cardPoints(card) : -1);

function after(shelf: ShelfCard[], hand: Card[], { targetId, cardIds }: Match) {
  return {
    shelf: shelf.filter(({ card }) => card.id !== targetId),
    hand: hand.filter(({ id }) => !cardIds.includes(id)),
  };
}

// Cards gone count most: those played, and the one a match in one color puts on the shelf. With
// two cards that match also makes the next player draw.
function matchValue(shelf: ShelfCard[], hand: Card[], { targetId, cardIds }: Match): number {
  const cards = hand.filter(({ id }) => cardIds.includes(id));
  if (cards.length === hand.length) return 100;
  const target = shelf.find(({ card }) => card.id === targetId);
  const bonus = target !== undefined && sameColor([target.card, ...cards]);
  const special = cards.filter(({ face }) => face.kind !== 'number').length;
  const points = cards.reduce((sum, card) => sum + cardPoints(card), 0);
  return cards.length * (bonus ? 10.5 : 7) + (bonus ? 7 : 0) - special * 2 + points / 20;
}

function restValue(shelf: ShelfCard[], hand: Card[]): number {
  const match = best(matchesFor(shelf, hand), (one) => matchValue(shelf, hand, one));
  if (!match) return 0;
  const left = after(shelf, hand, match);
  return matchValue(shelf, hand, match) + restValue(left.shelf, left.hand);
}
