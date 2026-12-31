<script lang="ts">
  import {
    matchesFor,
    playableCardIds,
    type Card as EngineCard,
    type PlayerView,
    type Seat,
  } from '@siji/engine';
  import type { Snippet } from 'svelte';
  import Card from '../cards/Card.svelte';
  import { shelfLayout, sumText } from '../lib/counting';
  import { cardFlights, type Landing } from '../lib/flights.svelte';
  import type { GameClient } from '../lib/game-client.svelte';
  import { motion } from '../lib/motion';
  import { handCardWidth, shortcutKey, wide } from '../lib/table';
  import { strings } from '../strings';
  import Actions from './Actions.svelte';
  import DrawnCards from './DrawnCards.svelte';
  import Hand from './Hand.svelte';
  import type { IconName } from './Icon.svelte';
  import Shelf from './Shelf.svelte';
  import TableCenter from './TableCenter.svelte';
  import TableFrame from './TableFrame.svelte';
  import TableNews from './TableNews.svelte';
  import TurnStatus from './TurnStatus.svelte';

  // The table of Siji Ngitung: pick one or two cards from the hand, then the card on the shelf
  // they come to.
  let {
    view,
    client,
    chat,
    onHelp,
    onExit,
  }: {
    view: PlayerView;
    client: GameClient;
    chat?: Snippet;
    onHelp: () => void;
    onExit: () => void;
  } = $props();

  const text = strings.counting;
  // The room for the shelf on a phone; a laptop always has enough.
  let room = $state({ width: 0, height: 0 });
  const shelf = $derived(
    wide.current
      ? { columns: 3, card: 88 }
      : shelfLayout(view.shelf.length, room.width, room.height),
  );
  const deckWidth = $derived.by(() => {
    if (wide.current) return 96;
    return room.height < 126 ? 40 : 62;
  });

  const myTurn = $derived(view.turn === view.seat);
  const matching = $derived(myTurn && view.phase === 'turn');
  const placing = $derived(myTurn && view.phase === 'place');
  const matched = $derived(view.shelf.some((spot) => spot.matched.length > 0));
  const canDraw = $derived(matching && !matched && !view.drew);
  const canEnd = $derived(matching && !canDraw);
  const playable = $derived(new Set(playableCardIds(view)));

  // A selection made before the state changed is dropped.
  let selection = $state<{ cardIds: string[]; rev: number }>({ cardIds: [], rev: -1 });
  const selected = $derived(selection.rev === view.rev ? selection.cardIds : []);
  const chosen = $derived(view.hand.filter(({ id }) => selected.includes(id)));
  // The matches that hold every selected card: with exactly those cards, or with one more.
  const matches = $derived(
    matching && selected.length > 0
      ? matchesFor(view.shelf, view.hand).filter(({ cardIds }) =>
          selected.every((id) => cardIds.includes(id)),
        )
      : [],
  );
  const targets = $derived(
    new Set(
      matches
        .filter(({ cardIds }) => cardIds.length === selected.length)
        .map(({ targetId }) => targetId),
    ),
  );
  const partners = $derived(
    new Set(matches.flatMap(({ cardIds }) => cardIds.filter((id) => !selected.includes(id)))),
  );

  function select(cardIds: string[]) {
    selection = { cardIds, rev: view.rev };
  }

  function tap({ id }: EngineCard) {
    if (!playable.has(id)) return;
    if (placing && selected.includes(id)) return client.place(id);
    if (selected.includes(id)) return select(selected.filter((one) => one !== id));
    select(partners.has(id) ? [...selected, id] : [id]);
  }

  // The button turns from Draw into Done under the finger, so Done ignores taps for a moment.
  const endDelay = 500;
  let endShownAt = 0;
  $effect(() => {
    if (canEnd) endShownAt = Date.now();
  });

  function endTurn() {
    if (Date.now() - endShownAt >= endDelay) client.decide('endTurn');
  }

  type MainAction = { icon: IconName; label: string; enabled: boolean; run: () => void };
  const main = $derived.by((): MainAction => {
    if (placing) {
      const [card] = selected;
      return {
        icon: 'stack',
        label: text.put,
        enabled: card !== undefined,
        run: () => card && client.place(card),
      };
    }
    if (canEnd) return { icon: 'check', label: text.endTurn, enabled: true, run: endTurn };
    return { icon: 'draw', label: strings.table.draw, enabled: canDraw, run: draw };
  });

  const draw = () => client.decide('draw');

  const hint = $derived.by(() => {
    if (!myTurn) return strings.table.waitFor(client.nameOf(view.turn));
    if (placing) return text.putHint(view.owed);
    if (targets.size > 0) return text.pickTarget(sumText(chosen));
    if (partners.size > 0) return text.pickPartner(sumText(chosen));
    if (playable.size > 0) return matched ? text.findMore : text.find;
    if (canDraw) return text.draw;
    if (!matched) return text.stillNothing;
    return view.owed > 0 ? text.doneBonus(view.owed) : text.done;
  });

  function stamp() {
    const match = client.events.find((event) => event.type === 'matched');
    if (!match?.sameColor) return null;
    const color = [match.target, ...match.cards].find((card) => card.color)?.color;
    return { text: text.sameColor, color: color ?? 'kunyit' };
  }

  // Dealing shows only when the table opens on a new round, and stops before later draws.
  // svelte-ignore state_referenced_locally
  let dealing = $state(client.events.some((event) => event.type === 'roundStarted'));
  $effect(() => {
    if (!dealing) return;
    const timer = setTimeout(() => (dealing = false), motion.deal);
    return () => clearTimeout(timer);
  });

  let table = $state<HTMLElement>()!;
  let deck: HTMLButtonElement;
  let hand: Hand;
  const find = (selector: string) => table.querySelector(selector) ?? table;
  const filled = $derived(
    client.events.flatMap((event) => (event.type === 'shelfFilled' ? event.cards : [])),
  );
  // An opponent's card flies to their avatar.
  function landingOf(seat: Seat): Landing {
    const element = find(`[data-seat="${seat}"] > .avatar`);
    return { element, card: null, width: 28, target: '' };
  }
  // svelte-ignore state_referenced_locally
  const flights = cardFlights({
    client,
    view: () => view,
    element: () => table,
    deck: () => deck,
    hand: () => hand,
    handWidth: handCardWidth,
    dealing: () => dealing,
    landingOf,
    middle: () =>
      filled.map((card) => ({
        element: find(`[data-shelf="${card.id}"]`),
        card,
        width: shelf.card,
        target: card.id,
      })),
  });

  // Arrows move over the cards that can be used, Enter selects one, and 1 to 6 pick the card on
  // the shelf.
  function shortcut(event: KeyboardEvent) {
    const key = shortcutKey(event);
    if (key === 'arrowleft' || key === 'arrowright') {
      event.preventDefault();
      moveFocus(key === 'arrowright' ? 1 : -1);
      return;
    }
    const target = view.shelf[Number(key) - 1]?.card.id;
    if (target !== undefined && targets.has(target)) client.match(target, selected);
  }

  function moveFocus(step: 1 | -1) {
    const cards = [...table.querySelectorAll<HTMLElement>('[data-card][aria-disabled="false"]')];
    const current = cards.findIndex((card) => card === document.activeElement);
    const next = current === -1 && step === -1 ? cards.length - 1 : current + step;
    cards[(next + cards.length) % cards.length]?.focus();
  }
</script>

<svelte:window onkeydown={shortcut} />

<TableFrame {view} {client} color="var(--room)" {chat} {onHelp} {onExit} bind:element={table}>
  <TableCenter {view} {client} clockOnEdge>
    <div class="board">
      <div class="stock">
        <button
          class="deck"
          aria-label={strings.table.drawFromDeck}
          disabled={!canDraw}
          bind:this={deck}
          onclick={draw}
        >
          <Card suit="back" width={deckWidth} blink={2.3} />
        </button>
        <span class="deck-count" role="img" aria-label={strings.table.deckLeft(view.drawCount)}>
          {view.drawCount}
        </span>
      </div>
      <div class="room" bind:clientWidth={room.width} bind:clientHeight={room.height}>
        <Shelf
          shelf={view.shelf}
          width={shelf.card}
          columns={shelf.columns}
          {targets}
          {dealing}
          awaited={flights.awaited}
          flown={filled.map(({ id }) => id)}
          onPick={(target) => client.match(target, selected)}
        />
      </div>
      <TableNews {view} {client} {stamp} />
    </div>
  </TableCenter>

  <DrawnCards flights={flights.current} onLand={flights.land} />

  {#snippet bottom()}
    <TurnStatus {view} {client} {hint} hintLines={2} />
    <Hand
      cards={view.hand}
      width={handCardWidth()}
      {playable}
      {selected}
      {partners}
      {myTurn}
      {dealing}
      awaited={flights.awaited}
      flies={flights.drawnBy(view.seat) > 0}
      onTap={tap}
      bind:this={hand}
    />
    <Actions {view} {client} {main} keyboardHint={text.keyboardHint} />
  {/snippet}
</TableFrame>

<style>
  .board {
    position: absolute;
    inset: 12px 6px;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .room {
    display: flex;
    flex: 1 1 0;
    align-items: center;
    align-self: stretch;
    justify-content: center;
    min-width: 0;
  }

  .stock {
    display: flex;
    flex: none;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }

  .deck {
    padding: 0;
    border: 0;
    border-radius: 10px;
    background: transparent;
    box-shadow:
      2px 3px 0 var(--ink),
      4px 6px 0 var(--card-back);
  }

  .deck:disabled {
    cursor: default;
  }

  .deck-count {
    padding: 1px 8px;
    border: 2px solid var(--ink);
    border-radius: 6px;
    background: var(--kunyit);
    color: var(--ink);
    font-weight: 700;
    font-size: 14px;
    line-height: 20px;
  }

  @media (min-width: 900px) and (min-height: 600px) {
    .board {
      position: relative;
      inset: auto;
      justify-content: center;
      gap: 32px;
      width: 100%;
      height: 300px;
    }

    .room {
      flex: none;
    }
  }
</style>
