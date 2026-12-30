import type { Card, Color, Pending, PlayerView, Rules } from './types';

// The part of the table that decides legal moves; available from both GameState and PlayerView.
export type Table = { rules: Rules; activeColor: Color; top: Card | null; hand: Card[] };

export function canPlay(table: Table, card: Card): boolean {
  if (card.face.kind === 'wild') return true;
  if (card.face.kind === 'wild4') {
    return table.rules.challenge || !table.hand.some((c) => c.color === table.activeColor);
  }
  if (card.color === table.activeColor) return true;
  const top = table.top?.face;
  if (!top || top.kind !== card.face.kind) return false;
  return top.kind !== 'number' || (card.face.kind === 'number' && card.face.value === top.value);
}

// Stack the same kind of card (or, if chosen, a +4 on a +2), never on the opponent's last card.
export function canStack(
  table: Table,
  pending: Pending['kind'] | undefined,
  opponentCount: number,
  card: Card,
): boolean {
  if (!table.rules.stack || opponentCount === 0) return false;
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
    case 'turn':
      return ids((card) => canPlay(table, card));
    case 'drawn':
      return view.drawnCardId ? [view.drawnCardId] : [];
    case 'respond':
      return ids((card) => canStack(table, view.pending?.kind, view.opponentCount, card));
    default:
      return [];
  }
}
