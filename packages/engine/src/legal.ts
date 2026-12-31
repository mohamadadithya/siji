import { isCounting, matchesFor } from './counting';
import type { Card, Color, Pending, PlayerView, Rules, Seat } from './types';

// The part of the table that decides legal moves; available from both GameState and PlayerView.
export type Table = { rules: Rules; activeColor: Color; top: Card | null; hand: Card[] };

// The next seat still playing in the current direction; available from GameState and PlayerView.
export function nextSeat(order: { out: boolean[]; direction: 1 | -1 }, seat: Seat): Seat {
  const count = order.out.length;
  let index: number = seat;
  for (let tries = 0; tries < count; tries++) {
    index = (index + order.direction + count) % count;
    if (!order.out[index]) return index as Seat;
  }
  return seat;
}

export function canPlay(table: Table, card: Card): boolean {
  if (card.face.kind === 'wild' || card.face.kind === 'dare') return true;
  if (card.face.kind === 'wild4') {
    return table.rules.challenge || !table.hand.some((c) => c.color === table.activeColor);
  }
  if (card.color === table.activeColor) return true;
  const top = table.top?.face;
  if (!top || top.kind !== card.face.kind) return false;
  return top.kind !== 'number' || (card.face.kind === 'number' && card.face.value === top.value);
}

// Stack the same kind of card (or, if chosen, a +4 on a +2), never on a player's last card.
export function canStack(
  table: Table,
  pending: Pending['kind'] | undefined,
  fromCount: number, // cards left with whoever played the stack
  card: Card,
): boolean {
  if (!table.rules.stack || fromCount === 0) return false;
  const kind = card.face.kind;
  const wild4OnDraw2 = table.rules.wild4OnDraw2 && pending === 'draw2' && kind === 'wild4';
  if (kind !== pending && !wild4OnDraw2) return false;
  return kind !== 'wild4' || canPlay(table, card);
}

export function playableCardIds(view: PlayerView): string[] {
  if (view.turn !== view.seat) return [];
  const table = {
    rules: view.rules,
    activeColor: view.activeColor,
    top: view.topCard,
    hand: view.hand,
  };
  const ids = (allowed: (card: Card) => boolean) => view.hand.filter(allowed).map((c) => c.id);
  switch (view.phase) {
    case 'turn': {
      if (!isCounting(view.rules)) return ids((card) => canPlay(table, card));
      const useful = matchesFor(view.shelf, view.hand).flatMap(({ cardIds }) => cardIds);
      return ids(({ id }) => useful.includes(id));
    }
    case 'reward':
    case 'place':
      return ids(() => true);
    case 'drawn':
      return view.drawnCardId ? [view.drawnCardId] : [];
    case 'respond':
      return ids((card) => {
        const fromCount = view.pending ? (view.handCounts[view.pending.from] ?? 0) : 0;
        return canStack(table, view.pending?.kind, fromCount, card);
      });
    default:
      return [];
  }
}
