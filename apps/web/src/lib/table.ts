import type { Market, PlayerView, Seat } from '@siji/engine';
import { MediaQuery } from 'svelte/reactivity';
import { innerHeight } from 'svelte/reactivity/window';
import { strings } from '../strings';

// What the tables of both games share.

export const wide = new MediaQuery('(min-width: 900px) and (min-height: 600px)');

// On a phone shorter than 640 px the hand shrinks with the height, down to 60 px wide cards
// at 540 px, so the table still fits and its buttons need no scrolling. The overlap shrinks
// with it (--card-scale), so 44 px of each card stays visible to tap.
export function handCardWidth(): number {
  if (wide.current) return 124;
  return Math.round(Math.min(82, Math.max(60, 82 - (640 - (innerHeight.current ?? 844)) * 0.22)));
}

// The other players in seat order after this one. A player who left gives up the seat, so only
// players with a name show; one who timed out stays, marked as out.
export const opponentsOf = (view: PlayerView, nameOf: (seat: Seat) => string): Seat[] =>
  view.handCounts
    .map((_, offset) => ((view.seat + offset + 1) % view.handCounts.length) as Seat)
    .slice(0, -1)
    .filter((seat) => !view.out[seat] || nameOf(seat) !== '');

// Why a player is out. Only Siji Juragan has more than one reason.
export function outLabel({ market }: { market: Market | null }, seat: Seat): string {
  const isBankrupt = market?.fallen.some((one) => one.seat === seat && !one.left);
  return isBankrupt ? strings.trading.bankrupt : strings.table.out;
}

export const holdsLast = (view: PlayerView, seat: Seat) =>
  !view.out[seat] && view.handCounts[seat] === 1;

// The key of a table shortcut, or null when the key press is meant for something else.
export function shortcutKey(event: KeyboardEvent): string | null {
  if (event.metaKey || event.ctrlKey || event.altKey) return null;
  if (document.querySelector('dialog[open]')) return null;
  const target = event.target as HTMLElement;
  if (target.closest('input, textarea, button, a') && event.key === 'Enter') return null;
  return event.key.toLowerCase();
}
