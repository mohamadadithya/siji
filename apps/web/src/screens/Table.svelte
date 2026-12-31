<script lang="ts" module>
  import type { GameEvent } from '@siji/engine';

  // The update whose drawn cards flew last. The table opens again after the color picker or the
  // guide, and must not show the same draw twice.
  let flownEvents: GameEvent[] | null = null;
</script>

<script lang="ts">
  import {
    playableCardIds,
    type Card as EngineCard,
    type PlayerView,
    type Seat,
  } from '@siji/engine';
  import type { Snippet } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { fade } from 'svelte/transition';
  import Card from '../cards/Card.svelte';
  import { cardLabel, cardProps } from '../cards/fromEngine';
  import type { GameClient } from '../lib/game-client.svelte';
  import {
    growColor,
    motion,
    opponentCardIn,
    opponentCardOut,
    popIn,
    receiveCard,
  } from '../lib/motion';
  import { handCardWidth, opponentsOf, shortcutKey, wide } from '../lib/table';
  import { strings } from '../strings';
  import Actions from './Actions.svelte';
  import DrawnCards, { type Flight } from './DrawnCards.svelte';
  import Hand from './Hand.svelte';
  import TableCenter from './TableCenter.svelte';
  import TableFrame from './TableFrame.svelte';
  import TableNews from './TableNews.svelte';
  import TurnStatus from './TurnStatus.svelte';

  let {
    view,
    client,
    chat,
    onWild,
    onSwap,
    onHelp,
    onExit,
  }: {
    view: PlayerView;
    client: GameClient;
    chat?: Snippet;
    onWild: (cardId: string) => void;
    onSwap: (cardId: string) => void;
    onHelp: () => void;
    onExit: () => void;
  } = $props();

  const reducedMotion = new MediaQuery('(prefers-reduced-motion: reduce)');
  const size = $derived({
    ...(wide.current ? { back: 60, deck: 150, top: 160 } : { back: 40, deck: 112, top: 124 }),
    hand: handCardWidth(),
  });
  const others = $derived(opponentsOf(view, (seat) => client.nameOf(seat)));
  // With one opponent the table shows their held cards; with more, only the row of players.
  const many = $derived(others.length > 1);
  const opponent = $derived(others[0] ?? view.seat);
  const playing = $derived(view.out.filter((out) => !out).length);
  const myTurn = $derived(view.turn === view.seat);
  const canDraw = $derived(myTurn && view.phase === 'turn');
  const canKeep = $derived(myTurn && view.phase === 'drawn');
  const playable = $derived(new Set(playableCardIds(view)));
  // Nothing in the hand fits: a bubble points at the deck.
  const mustDraw = $derived(canDraw && playable.size === 0);
  const opponentBacks = $derived(
    Array.from({ length: Math.min(view.handCounts[opponent] ?? 0, 7) }, (_, i) => i),
  );
  let hand: Hand;
  let table = $state<HTMLElement>()!;
  let deck: HTMLButtonElement;

  // First tap selects, second tap plays. A selection made before the state changed is dropped.
  let selection = $state<{ cardId: string; rev: number } | null>(null);
  const selected = $derived(selection?.rev === view.rev ? selection.cardId : null);

  function tap(card: EngineCard) {
    if (!playable.has(card.id)) return;
    if (selected !== card.id) {
      selection = { cardId: card.id, rev: view.rev };
      return;
    }
    play(card);
  }

  function play(card: EngineCard) {
    if (card.color === null) onWild(card.id);
    else if (picksSwap(card)) onSwap(card.id);
    else client.play(card.id);
  }

  let cardOverTable = $state(false);

  // With the 7-0 rule and three or more players, a 7 that is not the last card swaps with
  // someone the player picks.
  function picksSwap(card: EngineCard) {
    const seven = card.face.kind === 'number' && card.face.value === 7;
    return view.rules.sevenZero && seven && playing > 2 && view.hand.length > 1;
  }

  // Cards on the piles lie a little askew, each at its own angle, so they look dropped by hand.
  // The angle comes from the card id, so a card keeps it when the next one covers it.
  function askew(id: string) {
    let hash = 0;
    for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    return { angle: (hash % 25) - 12, x: ((hash >> 5) % 13) - 6, y: ((hash >> 9) % 9) - 4 };
  }
  const covered = $derived(client.pile.filter((card) => card.id !== view.topCard?.id));
  const top = $derived(view.topCard ? askew(view.topCard.id) : null);
  // The deck looks thicker the more cards it holds: up to three edges show under the top card.
  const deckEdges = $derived(Math.min(3, Math.ceil(view.drawCount / 25)));

  // Opponent backs fan out like a held hand. Backs added by a draw slide in one after another.
  let seenBacks: number | null = null;
  const firstNewBack = $derived.by(() => {
    const first = seenBacks ?? opponentBacks.length;
    seenBacks = opponentBacks.length;
    return first;
  });
  function fan(index: number) {
    const middle = (opponentBacks.length - 1) / 2;
    const offset = index - middle;
    return { angle: offset * 4, drop: offset * offset * 1.5 };
  }

  // Dealing shows only when the table opens on a new round, and stops before later draws.
  // svelte-ignore state_referenced_locally
  let dealing = $state(client.events.some((event) => event.type === 'roundStarted'));
  $effect(() => {
    if (!dealing) return;
    const timer = setTimeout(() => (dealing = false), motion.deal);
    return () => clearTimeout(timer);
  });

  // Every drawn card flies from the deck to its new holder, one after another: into the hand,
  // the opponent's fan, or the avatar when there are more opponents. Its place waits empty.
  let flights = $state.raw<Flight[]>([]);
  const awaited = $derived(new Set(flights.map((flight) => flight.target)));
  const drawnBy = (seat: Seat) =>
    client.events.reduce(
      (sum, event) => (event.type === 'drew' && event.seat === seat ? sum + event.count : sum),
      0,
    );
  let opening = true;
  $effect(() => {
    const events = client.events;
    // A table that just opened is still coming in, or dealing, and a +2 or +4 lands first.
    let wait = events.some((event) => event.type === 'played') ? motion.play : 0;
    if (opening) wait = dealing ? motion.deal : motion.screen;
    opening = false;
    if (events === flownEvents) return;
    flownEvents = events;
    if (reducedMotion.current) return;
    const started = view.handCounts.flatMap((_, seat) => flightsTo(seat as Seat, wait));
    if (started.length > 0) flights = [...flights, ...started];
  });

  function flightsTo(seat: Seat, wait: number): Flight[] {
    const count = drawnBy(seat);
    const held = view.handCounts[seat] ?? 0;
    const start = middleOf(deck);
    // The hand may be about to scroll, and the card's place with it.
    const scrolled = seat === view.seat ? hand.pendingScroll() : 0;
    const area = middleOf(seat === view.seat ? table.querySelector('.hand-area')! : table);
    return Array.from({ length: count }, (_, order) => {
      const { element, card, width, target } = landingFor(seat, held - count + order);
      const end = middleOf(element);
      const reach = (area.width - width) / 2;
      return {
        id: `${view.rev}-${seat}-${order}`,
        card,
        width,
        // A place scrolled out of sight: the card goes to that side of the hand.
        x: Math.min(area.x + reach, Math.max(area.x - reach, end.x - scrolled)),
        y: end.y,
        from: { x: start.x, y: start.y, scale: start.width / width },
        delay: wait + order * motion.drawGap,
        target,
      };
    });
  }

  // Drawn cards join the end of the hand, so the place in the hand tells which card it is.
  function landingFor(seat: Seat, index: number) {
    const find = (selector: string) => table.querySelector(selector) ?? table;
    if (seat === view.seat) {
      const card = view.hand[index] ?? null;
      const target = card?.id ?? '';
      return { element: find(`[data-card="${target}"]`), card, width: size.hand, target };
    }
    if (many) {
      const element = find(`[data-seat="${seat}"] > :first-child`);
      return { element, card: null, width: 28, target: '' };
    }
    // Backs beyond the fan land on its last one, which is there already.
    const last = opponentBacks.length - 1;
    const target = index > last ? '' : `back-${index}`;
    const element = find(`[data-back="${Math.min(index, last)}"]`);
    return { element, card: null, width: size.back, target };
  }

  // Measured inside the table's border (the awning), as the table may still be growing into place.
  function middleOf(element: Element) {
    const box = element.getBoundingClientRect();
    const frame = table.getBoundingClientRect();
    const scale = frame.width / table.offsetWidth;
    return {
      x: (box.left + box.width / 2 - frame.left) / scale - table.clientLeft,
      y: (box.top + box.height / 2 - frame.top) / scale - table.clientTop,
      width: box.width / scale,
    };
  }

  const reshuffled = $derived(client.events.some((event) => event.type === 'reshuffled'));

  // An action card stamps its name on the table.
  function stamp() {
    const played = client.events.find((event) => event.type === 'played');
    if (played?.type !== 'played' || played.card.face.kind === 'number') return null;
    const text = strings.table.stamps[played.card.face.kind];
    return text ? { text, color: played.color } : null;
  }

  // Tapping Draw quickly, card after card, must not keep the first card that fits: the button
  // turns into Keep under the finger, so Keep ignores taps for a moment.
  const keepDelay = 500;
  let keepShownAt = 0;
  $effect(() => {
    if (canKeep) keepShownAt = Date.now();
  });

  function leftAction() {
    if (canDraw) return client.decide('draw');
    if (canKeep && Date.now() - keepShownAt >= keepDelay) client.decide('keep');
  }

  // Arrows choose among the playable cards, Enter plays.
  function shortcut(event: KeyboardEvent) {
    const key = shortcutKey(event);
    if (key === 'arrowleft' || key === 'arrowright') {
      event.preventDefault();
      moveSelection(key === 'arrowright' ? 1 : -1);
    } else if (key === 'enter') {
      const card = view.hand.find((c) => c.id === selected);
      if (card) tap(card);
    }
  }

  function moveSelection(step: 1 | -1) {
    const choices = view.hand.filter((card) => playable.has(card.id));
    if (choices.length === 0) return;
    const current = choices.findIndex((card) => card.id === selected);
    const next = current === -1 && step === -1 ? choices.length - 1 : current + step;
    const card = choices[(next + choices.length) % choices.length];
    if (!card) return;
    selection = { cardId: card.id, rev: view.rev };
    table.querySelector<HTMLElement>(`[data-card="${card.id}"]`)?.focus();
  }

  const hint = $derived.by(() => {
    if (!myTurn) return strings.table.waitFor(client.nameOf(view.turn));
    if (view.phase === 'drawn') return strings.table.playOrKeep;
    const color = strings.colors[view.activeColor];
    const face = view.topCard?.face;
    const isWild = view.topCard?.color === null;
    if (face?.kind === 'number') return strings.table.matchNumber(color, face.value);
    if (face && !isWild) {
      return strings.table.matchSymbol(color, strings.cards.faces[face.kind]);
    }
    return strings.table.matchColor(color);
  });
</script>

<svelte:window onkeydown={shortcut} />

<TableFrame
  {view}
  {client}
  color="var(--wall-{view.activeColor})"
  {chat}
  {onHelp}
  {onExit}
  bind:element={table}
>
  <div class={['opponent-cards', { dealing, thinking: !myTurn, hidden: many }]} aria-hidden="true">
    {#each many ? [] : opponentBacks as index (index)}
      <div
        class={['opponent-card', { awaited: awaited.has(`back-${index}`) }]}
        data-back={index}
        style:rotate="{fan(index).angle}deg"
        style:translate="0 {fan(index).drop}px"
        style:--order={index}
        in:opponentCardIn={{
          order: Math.max(0, index - firstNewBack),
          flies: drawnBy(opponent) > 0,
        }}
        out:opponentCardOut
      >
        <Card suit="back" width={size.back} blink={(index * 1.3) % 4.6} />
      </div>
    {/each}
  </div>

  <TableCenter {view} {client} height={270}>
    <div class={['board', { target: cardOverTable }]}>
      {#key view.activeColor}
        <div
          class="color-field"
          style:background="var(--card-{view.activeColor})"
          aria-hidden="true"
          in:growColor
        ></div>
      {/key}
      <button
        class={['deck', { shuffle: reshuffled }]}
        aria-label={strings.table.drawFromDeck}
        disabled={!canDraw}
        bind:this={deck}
        onclick={() => client.decide('draw')}
      >
        {#each Array.from({ length: deckEdges }, (_, index) => index) as edge (edge)}
          <span
            class="deck-edge"
            style:translate="{(deckEdges - edge) * 3}px {(deckEdges - edge) * 4}px"
          >
            <Card suit="back" width={size.deck} />
          </span>
        {/each}
        <span class="deck-top"><Card suit="back" width={size.deck} blink={2.3} /></span>
      </button>
      {#each covered as card (card.id)}
        <div
          class="discard"
          style:rotate="{askew(card.id).angle}deg"
          style:translate="{askew(card.id).x}px {askew(card.id).y}px"
          aria-hidden="true"
          out:fade={{ duration: motion.play }}
        >
          <Card {...cardProps(card)} width={size.top} />
        </div>
      {/each}
      {#if view.topCard && top}
        {#key view.topCard.id}
          <div
            class="discard"
            style:rotate="{top.angle}deg"
            style:translate="{top.x}px {top.y}px"
            role="img"
            aria-label={strings.table.topCard(cardLabel(view.topCard))}
            in:receiveCard={{ key: view.topCard.id }}
          >
            <Card {...cardProps(view.topCard)} width={size.top} blink={0.8} />
          </div>
        {/key}
      {/if}
      <TableNews {view} {client} {stamp} besideHint={mustDraw} />
      <div class="deck-count">{strings.table.deckLeft(view.drawCount)}</div>
      {#if mustDraw && !dealing}
        <div class="speech deck-hint" aria-hidden="true" in:popIn out:fade={{ duration: 150 }}>
          {strings.table.mustDraw}
        </div>
      {/if}
    </div>
  </TableCenter>

  <DrawnCards
    {flights}
    onLand={(landed) => (flights = flights.filter((flight) => flight !== landed))}
  />

  {#snippet bottom()}
    <TurnStatus {view} {client} {hint} />
    <Hand
      cards={view.hand}
      width={size.hand}
      {playable}
      selected={selected === null ? [] : [selected]}
      {myTurn}
      {dealing}
      {awaited}
      flies={drawnBy(view.seat) > 0}
      onTap={tap}
      onDrop={play}
      bind:over={cardOverTable}
      bind:this={hand}
    />
    <Actions
      {view}
      {client}
      main={{
        icon: canKeep ? 'keep' : 'draw',
        label: canKeep ? strings.table.keep : strings.table.draw,
        enabled: canDraw || canKeep,
        run: leftAction,
      }}
      keyboardHint={strings.table.keyboardHint}
    />
  {/snippet}
</TableFrame>

<style>
  .opponent-cards.hidden {
    display: none;
  }

  /* Held above the edge of the board. */
  .opponent-cards {
    position: relative;
    z-index: 1;
    display: flex;
    justify-content: center;
    margin-top: 20px;
    padding-left: 14px;
  }

  .opponent-card {
    margin-left: -14px;
    transform-origin: 50% 120%;
    transition:
      rotate var(--flip),
      translate var(--flip);
  }

  /* While the opponent decides, their cards sway in their hand. */
  .thinking:not(.dealing) .opponent-card {
    animation: sway 1.6s ease-in-out infinite alternate;
    animation-delay: calc(var(--order) * -0.2s);
  }

  @keyframes sway {
    from {
      transform: rotate(-2deg);
    }
    to {
      transform: rotate(2deg);
    }
  }

  /* At the start of a round, both hands are dealt from the deck, one card after another. */
  .dealing .opponent-card {
    animation: deal 320ms cubic-bezier(0.2, 0.8, 0.3, 1.2) backwards;
    animation-delay: calc(var(--order) * 70ms);
  }

  .board {
    position: relative;
    width: 390px;
    height: 250px;
    margin: 0 auto;
    zoom: var(--fit, 1);
  }

  /* A woven tray holds the deck. */
  .board::before {
    content: '';
    position: absolute;
    left: -2px;
    top: 34px;
    width: 188px;
    height: 188px;
    border: 7px solid var(--wood-edge);
    border-radius: 50%;
    background:
      repeating-linear-gradient(178deg, transparent 0 12px, var(--wood-grain) 12px 14px),
      var(--wood);
  }

  /* The discards go on an enamel plate, painted in the active color. */
  .color-field {
    position: absolute;
    left: 150px;
    top: -4px;
    width: 258px;
    height: 258px;
    border: 14px solid var(--white);
    border-radius: 50%;
    outline: 5px solid var(--laut);
    outline-offset: -5px;
  }

  .deck {
    position: absolute;
    left: 34px;
    top: 46px;
    padding: 0;
    border: 0;
    background: transparent;
    rotate: -5deg;
  }

  .deck:disabled {
    cursor: default;
  }

  .deck-top {
    position: relative;
    display: block;
  }

  .deck-edge {
    position: absolute;
    left: 0;
    top: 0;
    display: block;
    filter: brightness(0.82);
  }

  .shuffle {
    animation: shuffle 520ms ease-in-out;
  }

  @keyframes shuffle {
    25% {
      transform: rotate(-7deg) translateX(-6px);
    }
    50% {
      transform: rotate(6deg) translateX(6px);
    }
    75% {
      transform: rotate(-3deg);
    }
  }

  .discard {
    position: absolute;
    left: 212px;
    top: 30px;
    border: 5px solid var(--white);
    border-radius: 24px;
    box-shadow: 0 2px 6px rgb(35 18 58 / 18%);
  }

  /* Above the deck, pointing down at it, bobbing to catch the eye. */
  .deck-hint {
    left: 10px;
    top: -6px;
    max-width: 180px;
    padding: 6px 12px;
    font-size: 16px;
    line-height: 20px;
    animation: bob 0.9s ease-in-out infinite alternate;
  }

  .deck-hint::after {
    left: 40px;
    bottom: -9px;
    border-width: 0 3px 3px 0;
  }

  .deck-count {
    position: absolute;
    left: 34px;
    top: 220px;
    padding: 1px 8px;
    border: 2px solid var(--ink);
    border-radius: 6px;
    background: var(--kunyit);
    color: var(--ink);
    font-weight: 700;
    font-size: 14px;
    line-height: 20px;
  }

  /* A drawn card is still on its way from the deck. */
  .awaited {
    opacity: 0;
  }

  /* A card held over the table: the pile grows a little to take it. */
  .discard {
    transition: scale 150ms ease-out;
  }

  .target .discard {
    scale: 1.06;
  }

  /* A phone's browser toolbars leave less than the 844 px design height: the spacing tightens,
     and the board in the middle shrinks with the height left (fitHeight), so the hand and its
     buttons fit without scrolling. The hand keeps its size, so every card still shows 44 px. */
  @media (max-width: 899px) and (max-height: 800px), (max-height: 599px) {
    .opponent-cards {
      margin-top: 8px;
      zoom: 0.8;
    }
  }

  /* Laptop: the same table, wider. Status, hand and buttons share the bottom row. */
  @media (min-width: 900px) and (min-height: 600px) {
    .opponent-cards {
      position: absolute;
      top: 32px;
      left: 50%;
      margin: 0;
      translate: -50% 0;
    }

    .opponent-card {
      margin-left: -10px;
    }

    .board {
      width: 520px;
      height: 330px;
    }

    .color-field {
      left: 178px;
      top: -14px;
      width: 344px;
      height: 344px;
    }

    .board::before {
      left: -52px;
      top: 18px;
      width: 254px;
      height: 254px;
    }

    .deck {
      left: 0;
      top: 36px;
      rotate: -4deg;
    }

    /* Wide: the hint stands left of the deck and points right at it. */
    .deck-hint {
      left: auto;
      right: calc(100% + 24px);
      top: 120px;
      width: max-content;
    }

    .deck-hint::after {
      left: auto;
      right: -9px;
      bottom: auto;
      top: calc(50% - 7px);
      border-width: 3px 3px 0 0;
    }

    .discard {
      left: 260px;
      top: 26px;
      border-radius: 28px;
    }

    .deck-count {
      left: 0;
      top: 300px;
    }
  }
</style>
