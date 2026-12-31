import type { Card, GameEvent, PlayerView, Seat } from '@siji/engine';
import { MediaQuery } from 'svelte/reactivity';
import type { Flight } from '../screens/DrawnCards.svelte';
import type { GameClient } from './game-client.svelte';
import { motion } from './motion';

// Where a card from the deck comes down.
export type Landing = {
  element: Element;
  card: Card | null; // null: someone else's card, so only its back shows
  width: number;
  target: string; // what waits hidden for this card to land
};

type Table = {
  client: GameClient;
  view: () => PlayerView;
  element: () => HTMLElement;
  deck: () => HTMLElement;
  hand: () => { pendingScroll: () => number };
  handWidth: () => number;
  dealing: () => boolean;
  // Where a card of another player lands; `index`: its place in their hand.
  landingOf: (seat: Seat, index: number) => Landing;
  // Cards that go to the middle of the table instead of a hand.
  middle?: () => Landing[];
};

const reducedMotion = new MediaQuery('(prefers-reduced-motion: reduce)');

// The update whose drawn cards flew last. The table opens again after the color picker or the
// guide, and must not show the same draw twice.
let flownEvents: GameEvent[] | null = null;

// Every drawn card flies from the deck to its new holder, one after another. Its place waits
// empty.
export function cardFlights(table: Table) {
  let flights = $state.raw<Flight[]>([]);
  const awaited = $derived(flights.map((flight) => flight.target));
  let opening = true;

  $effect(() => {
    const { events } = table.client;
    const view = table.view();
    // A table that just opened is still coming in, or dealing, and a played card lands first.
    const landsFirst = events.some(({ type }) => ['played', 'matched', 'placed'].includes(type));
    let wait = landsFirst ? motion.play : 0;
    if (opening) wait = table.dealing() ? motion.deal : motion.screen;
    opening = false;
    if (events === flownEvents) return;
    flownEvents = events;
    if (reducedMotion.current) return;
    const landings = view.handCounts.flatMap((_, seat) => landingsOf(view, seat as Seat));
    const middle = table.middle?.() ?? [];
    const started = [
      ...landings.map(({ landing, order }) => flightTo(view, landing, wait, order)),
      ...middle.map((landing, order) => flightTo(view, landing, wait, order)),
    ];
    if (started.length > 0) flights = [...flights, ...started];
  });

  const drawnBy = (seat: Seat) =>
    table.client.events.reduce(
      (sum, event) => (event.type === 'drew' && event.seat === seat ? sum + event.count : sum),
      0,
    );

  // Drawn cards join the end of the hand, so the place in the hand tells which card it is.
  function landingsOf(view: PlayerView, seat: Seat) {
    const count = drawnBy(seat);
    const first = (view.handCounts[seat] ?? 0) - count;
    return Array.from({ length: count }, (_, order) => ({
      order,
      landing:
        seat === view.seat ? inHand(view, first + order) : table.landingOf(seat, first + order),
    }));
  }

  function inHand(view: PlayerView, index: number): Landing {
    const card = view.hand[index] ?? null;
    const target = card?.id ?? '';
    const element = table.element().querySelector(`[data-card="${target}"]`) ?? table.element();
    return { element, card, width: table.handWidth(), target };
  }

  function flightTo(view: PlayerView, landing: Landing, wait: number, order: number): Flight {
    const { element, card, width, target } = landing;
    const start = middleOf(table.deck());
    const end = middleOf(element);
    const handArea = element.closest('.hand-area');
    // The hand may be about to scroll, and the card's place with it.
    const scrolled = handArea ? table.hand().pendingScroll() : 0;
    const area = middleOf(handArea ?? table.element());
    const reach = (area.width - width) / 2;
    return {
      id: `${view.rev}-${target}-${end.x}-${end.y}-${order}`,
      card,
      width,
      // A place scrolled out of sight: the card goes to that side of the hand.
      x: Math.min(area.x + reach, Math.max(area.x - reach, end.x - scrolled)),
      y: end.y,
      from: { x: start.x, y: start.y, scale: start.width / width },
      delay: wait + order * motion.drawGap,
      target,
    };
  }

  // Measured inside the table's border (the awning), as the table may still be growing into place.
  function middleOf(element: Element) {
    const outer = table.element();
    const box = element.getBoundingClientRect();
    const frame = outer.getBoundingClientRect();
    const scale = frame.width / outer.offsetWidth;
    return {
      x: (box.left + box.width / 2 - frame.left) / scale - outer.clientLeft,
      y: (box.top + box.height / 2 - frame.top) / scale - outer.clientTop,
      width: box.width / scale,
    };
  }

  return {
    get current() {
      return flights;
    },
    get awaited() {
      return awaited;
    },
    drawnBy,
    land: (landed: Flight) => {
      flights = flights.filter((flight) => flight !== landed);
    },
  };
}
