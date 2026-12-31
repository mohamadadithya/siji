<script lang="ts" module>
  import type { GameEvent } from '@siji/engine';

  // The update whose drawn cards flew last. The table opens again after the color picker or the
  // guide, and must not show the same draw twice.
  let flownEvents: GameEvent[] | null = null;
</script>

<script lang="ts">
  import {
    playableCardIds,
    sameTeam,
    type Card as EngineCard,
    type PlayerView,
    type Seat,
  } from '@siji/engine';
  import { untrack, type Snippet } from 'svelte';
  import { flip } from 'svelte/animate';
  import { cubicOut } from 'svelte/easing';
  import { Tween } from 'svelte/motion';
  import { MediaQuery } from 'svelte/reactivity';
  import { innerHeight } from 'svelte/reactivity/window';
  import { fade } from 'svelte/transition';
  import Card from '../cards/Card.svelte';
  import { cardLabel, cardProps } from '../cards/fromEngine';
  import { secondsLeft } from '../lib/countdown.svelte';
  import type { GameClient } from '../lib/game-client.svelte';
  import {
    growColor,
    handCardIn,
    motion,
    opponentCardIn,
    opponentCardOut,
    popIn,
    receiveCard,
    sendCard,
    stampIn,
  } from '../lib/motion';
  import { fitHeight } from '../lib/fit';
  import { noticeFor } from '../lib/notices';
  import { teammates } from '../lib/teams';
  import { music, setMusic } from '../lib/music.svelte';
  import { setSound, shoutSiji, sound } from '../lib/sound.svelte';
  import { strings } from '../strings';
  import Avatar from './Avatar.svelte';
  import DrawnCards, { type Flight } from './DrawnCards.svelte';
  import Icon from './Icon.svelte';
  import MatchClock from './MatchClock.svelte';
  import ScrollFade from './ScrollFade.svelte';
  import Toggle from './Toggle.svelte';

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

  const ringLength = 145; // circumference of the timer ring, r = 23
  const wide = new MediaQuery('(min-width: 900px) and (min-height: 600px)');
  const reducedMotion = new MediaQuery('(prefers-reduced-motion: reduce)');
  // On a phone shorter than 640 px the hand shrinks with the height, down to 60 px wide cards
  // at 540 px, so the table still fits and its buttons need no scrolling. The overlap shrinks
  // with it (--card-scale), so 44 px of each card stays visible to tap.
  const phoneHand = $derived(
    Math.round(Math.min(82, Math.max(60, 82 - (640 - (innerHeight.current ?? 844)) * 0.22))),
  );
  const size = $derived(
    wide.current
      ? { back: 60, deck: 150, top: 160, hand: 124 }
      : { back: 40, deck: 112, top: 124, hand: phoneHand },
  );
  // The other players in seat order after this one. A player who left gives up the seat, so only
  // players with a name show; one who timed out stays, marked as out.
  const others = $derived(
    view.handCounts
      .map((_, offset) => ((view.seat + offset + 1) % view.handCounts.length) as Seat)
      .slice(0, -1)
      .filter((seat) => !view.out[seat] || client.nameOf(seat) !== ''),
  );
  // With one opponent the table shows their held cards; with more, a row of players.
  const many = $derived(others.length > 1);
  // More than three others are drawn smaller on a phone, and more than four take two rows.
  const crowd = $derived(others.length > 3 && !wide.current);
  const crowdColumns = $derived(others.length > 4 ? Math.ceil(others.length / 2) : 4);
  // The chat button next to the menu leaves four others less room.
  const packed = $derived(crowdColumns > 4 || (chat !== undefined && others.length === 4));
  const opponent = $derived(others[0] ?? view.seat);
  const opponentName = $derived(client.nameOf(opponent));
  const playing = $derived(view.out.filter((out) => !out).length);
  const myTurn = $derived(view.turn === view.seat);
  const canDraw = $derived(myTurn && view.phase === 'turn');
  const canKeep = $derived(myTurn && view.phase === 'drawn');
  const playable = $derived(new Set(playableCardIds(view)));
  const countLabel = (seat: Seat) =>
    view.out[seat] ? strings.table.out : strings.table.cardCount(view.handCounts[seat] ?? 0);
  // Nothing in the hand fits: a bubble points at the deck.
  const mustDraw = $derived(canDraw && playable.size === 0);
  const opponentBacks = $derived(
    Array.from({ length: Math.min(view.handCounts[opponent] ?? 0, 7) }, (_, i) => i),
  );
  const timer = secondsLeft(() => client.deadline);
  const calledBy = $derived(client.events.find((event) => event.type === 'called')?.seat);
  let menu: HTMLDialogElement;
  let hand: HTMLDivElement;
  let table: HTMLElement;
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

  // A playable card can also be dragged up onto the table: let go above the hand and it is
  // played at once. A sideways move stays a scroll of the hand; let go lower and it goes back.
  type Drag = {
    card: EngineCard;
    pointer: number;
    startX: number;
    startY: number;
    x: number;
    y: number;
    left: number;
    top: number;
    handTop: number;
    moving: boolean;
    returning: boolean;
  };
  let drag = $state<Drag | null>(null);
  // Where the card was let go, so it flies to the pile from there rather than from the hand.
  let dropped = $state<{ id: string; x: number; y: number } | null>(null);
  let draggedJustNow = false;
  const dragStart = 10;
  const dropAbove = 24;
  const overTable = $derived(
    drag !== null && drag.moving && !drag.returning && drag.y < drag.handTop - dropAbove,
  );

  function grab(event: PointerEvent, card: EngineCard) {
    if (event.button !== 0 || !playable.has(card.id) || drag) return;
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    drag = {
      card,
      pointer: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      left: rect.left,
      top: rect.top,
      handTop: hand.getBoundingClientRect().top,
      moving: false,
      returning: false,
    };
  }

  function move(event: PointerEvent) {
    if (!drag || drag.returning || event.pointerId !== drag.pointer) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moving) {
      if (Math.hypot(dx, dy) < dragStart) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        drag = null;
        return;
      }
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      drag.moving = true;
    }
    drag.x = event.clientX;
    drag.y = event.clientY;
  }

  function release(event: PointerEvent) {
    if (!drag || drag.returning || event.pointerId !== drag.pointer) return;
    if (!drag.moving) {
      drag = null;
      return;
    }
    draggedJustNow = true;
    if (!overTable) {
      putBack();
      return;
    }
    // The button's own offset in the hand is part of its box; the drop adds to it.
    const button = event.currentTarget as HTMLElement;
    const [shiftX = 0, shiftY = 0] = getComputedStyle(button)
      .translate.split(' ')
      .map((value) => Number.parseFloat(value) || 0);
    dropped = {
      id: drag.card.id,
      x: shiftX + drag.x - drag.startX,
      y: shiftY + drag.y - drag.startY,
    };
    const card = drag.card;
    drag = null;
    play(card);
  }

  // A wild card opens the color picker instead, and the card stays in the hand.
  $effect(() => {
    if (!dropped) return;
    const timer = setTimeout(() => (dropped = null), motion.play * 2);
    return () => clearTimeout(timer);
  });

  // Let go too low: the card glides back to its place in the hand.
  let ghost = $state<HTMLElement>();
  function putBack() {
    if (!drag || !ghost) return;
    drag.returning = true;
    const home = { translate: '0px 0px', rotate: '0deg', scale: '1' };
    const glide = ghost.animate([home], {
      duration: reducedMotion.current ? 0 : 200,
      easing: 'ease-out',
      fill: 'forwards',
    });
    glide.finished.then(
      () => (drag = null),
      () => (drag = null),
    );
  }

  function cancelDrag(event: PointerEvent) {
    if (drag && event.pointerId === drag.pointer && !drag.returning) drag = null;
  }

  function click(card: EngineCard) {
    if (draggedJustNow) {
      draggedJustNow = false;
      return;
    }
    tap(card);
  }

  // With the 7-0 rule and three or more players, a 7 that is not the last card swaps with
  // someone the player picks.
  function picksSwap(card: EngineCard) {
    const seven = card.face.kind === 'number' && card.face.value === 7;
    return view.rules.sevenZero && seven && playing > 2 && view.hand.length > 1;
  }

  // New cards in the hand arrive one after another. The ids seen before are kept outside the
  // reactive graph so only the latest update counts as new.
  let seenIds: string[] | null = null;
  const arrivals = $derived.by(() => {
    const ids = view.hand.map((card) => card.id);
    const fresh = seenIds ? ids.filter((id) => !seenIds?.includes(id)) : [];
    seenIds = ids;
    return fresh;
  });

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

  // When none of the cards that can be played shows in a long hand, the hand scrolls to the nearest
  // one. Only a change of what can be played does this, so it never undoes the player's own scroll.
  const handScroll = new Tween(0, { easing: cubicOut });
  const playableKey = $derived([...playable].join());
  let opening = true;
  $effect(() => {
    if (playableKey === '') return;
    untrack(() => {
      const area = hand.parentElement!;
      const left = revealingScroll();
      if (left === area.scrollLeft) return;
      void handScroll.set(area.scrollLeft, { duration: 0 });
      // The same time as a flight, so a drawn card and its place arrive together.
      const duration = opening || reducedMotion.current ? 0 : motion.draw;
      void handScroll.set(left, { duration });
    });
  });
  $effect(() => {
    hand.parentElement!.scrollLeft = handScroll.current;
  });

  // Where the hand has to scroll to, or already is. A card counts as showing when all of it is
  // clear of the faded edges.
  const handFade = 48; // --fade in ScrollFade
  function revealingScroll() {
    const area = hand.parentElement!;
    const end = area.scrollWidth - area.clientWidth;
    const stops = [...hand.querySelectorAll<HTMLElement>('[data-card]')]
      .filter((card) => playable.has(card.dataset.card ?? ''))
      .map((card) => {
        const left = card.offsetLeft - hand.offsetLeft;
        const first = Math.max(0, left + card.offsetWidth + handFade - area.clientWidth);
        const last = Math.max(0, left - handFade);
        return Math.min(end, last, Math.max(first, area.scrollLeft));
      });
    const distance = (stop: number) => Math.abs(stop - area.scrollLeft);
    return stops.sort((a, b) => distance(a) - distance(b))[0] ?? area.scrollLeft;
  }

  // Every drawn card flies from the deck to its new holder, one after another: into the hand,
  // the opponent's fan, or the avatar when there are more opponents. Its place waits empty.
  let flights = $state.raw<Flight[]>([]);
  const awaited = $derived(new Set(flights.map((flight) => flight.target)));
  const drawnBy = (seat: Seat) =>
    client.events.reduce(
      (sum, event) => (event.type === 'drew' && event.seat === seat ? sum + event.count : sum),
      0,
    );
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
    const scrolled = seat === view.seat ? revealingScroll() - hand.parentElement!.scrollLeft : 0;
    const area = middleOf(seat === view.seat ? hand.parentElement! : table);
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

  // Something shown for a moment after an update; it goes after `duration` or with the next update.
  function flash<T>(read: () => T | null, duration: number) {
    let shown = $state<{ value: T; rev: number } | null>(null);
    $effect(() => {
      const value = read();
      shown = value === null ? null : { value, rev: view.rev };
      if (value === null) return;
      const timer = setTimeout(() => (shown = null), duration);
      return () => clearTimeout(timer);
    });
    return {
      get current() {
        return shown;
      },
    };
  }

  // A short line for events the cards do not show.
  const notice = flash(
    () =>
      noticeFor(
        client.events,
        view.seat,
        (seat) => client.nameOf(seat),
        teammates(view, view.seat, client.names),
      ),
    motion.notice,
  );
  // An action card stamps its name on the table.
  const stamp = flash(() => {
    const played = client.events.find((event) => event.type === 'played');
    if (played?.type !== 'played' || played.card.face.kind === 'number') return null;
    return { text: strings.table.stamps[played.card.face.kind], color: played.color };
  }, motion.stamp);
  // Saying Siji shows as a speech bubble on the caller's side of the table.
  const bubble = flash(() => calledBy ?? null, motion.notice);

  // The last card makes the board beat like a heart and marks whoever holds it.
  const holdsLast = (seat: Seat) => !view.out[seat] && view.handCounts[seat] === 1;
  const lastCard = $derived({ mine: view.hand.length === 1, theirs: others.some(holdsLast) });
  const catchable = $derived(
    view.catchable !== null && !sameTeam(view, view.catchable, view.seat) ? view.catchable : null,
  );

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

  const canCall = $derived(view.hand.length === 1);

  function rightAction() {
    if (catchable !== null) return client.signal('catch');
    if (!canCall) return;
    shoutSiji();
    client.signal('call');
  }

  // The back button opens the menu and closes it again; App keeps the match in the history.
  function toggleMenu() {
    if (menu.open) menu.close();
    else menu.showModal();
  }

  // Arrows choose among the playable cards, Enter plays, D draws or keeps, S says Siji.
  function shortcut(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey || document.querySelector('dialog[open]'))
      return;
    const target = event.target as HTMLElement;
    if (target.closest('input, textarea, button, a') && event.key === 'Enter') return;
    const key = event.key.toLowerCase();
    if (key === 'arrowleft' || key === 'arrowright') {
      event.preventDefault();
      moveSelection(key === 'arrowright' ? 1 : -1);
    } else if (key === 'enter') {
      const card = view.hand.find((c) => c.id === selected);
      if (card) tap(card);
    } else if (key === 'd') {
      // Holding the key down draws one card, not one per repeat.
      if (!event.repeat) leftAction();
    } else if (key === 's') {
      rightAction();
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
    hand.querySelector<HTMLElement>(`[data-card="${card.id}"]`)?.focus();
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

<svelte:window onkeydown={shortcut} onpopstate={toggleMenu} />

<main
  class={['screen fit table', { shake: client.cues.includes('hit') }]}
  style:--screen-bg="var(--table-{view.activeColor})"
  style:--hit="{motion.hit}ms"
  style:--flip="{motion.flip}ms"
  bind:this={table}
>
  <header>
    {#if many}
      <ul
        class={['players', { reversed: view.direction === -1, crowd, packed }]}
        style:--columns={crowdColumns}
        aria-label={strings.table.players(strings.table.directions[view.direction])}
      >
        {#each others as seat (seat)}
          <li
            class={[
              'player',
              { moving: view.turn === seat, last: holdsLast(seat), out: view.out[seat] },
            ]}
            data-seat={seat}
          >
            <Avatar name={client.nameOf(seat)} {seat} size={crowd ? 28 : 40} />
            <span
              class={[
                'player-name',
                { pulse: calledBy === seat, mate: sameTeam(view, seat, view.seat) },
              ]}
            >
              {client.nameOf(seat)}
              {#if sameTeam(view, seat, view.seat)}
                <span class="visually-hidden">({strings.teams.mate})</span>
              {/if}
            </span>
            {#if crowd}
              <span class="player-count" role="img" aria-label={countLabel(seat)}>
                {view.out[seat] ? '–' : view.handCounts[seat]}
              </span>
            {:else}
              <span class="player-count">{countLabel(seat)}</span>
            {/if}
          </li>
        {/each}
      </ul>
    {:else}
      <Avatar name={opponentName} seat={opponent} size={wide.current ? 56 : 48} />
      <div class="opponent">
        <div class={['name', { pulse: calledBy === opponent, last: lastCard.theirs }]}>
          {opponentName}
        </div>
        <div>{strings.table.cardCount(view.handCounts[opponent] ?? 0)}</div>
      </div>
    {/if}
    <div class={['tools', { stacked: crowd && others.length > 4 }]}>
      <button
        class="icon-button"
        aria-label={strings.table.openMenu}
        onclick={() => menu.showModal()}
      >
        <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
          <path
            d="M3 6 H19 M3 11 H19 M3 16 H19"
            stroke="currentColor"
            stroke-width="3"
            stroke-linecap="round"
          />
        </svg>
      </button>
      {@render chat?.()}
    </div>
  </header>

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

  <div
    class={['center fit-region', { tense: lastCard.mine || lastCard.theirs }]}
    {@attach fitHeight(270)}
  >
    <div class={['board', { target: overTable }]}>
      {#key view.activeColor}
        <div
          class="color-field"
          style:background="var(--{view.activeColor})"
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
      <div class={['notice', { 'beside-hint': mustDraw }]} aria-live="polite">
        {#if notice.current}
          {#key notice.current.rev}
            <span in:popIn out:fade={{ duration: 150 }}>{notice.current.value}</span>
          {/key}
        {/if}
      </div>
      {#if stamp.current}
        {#key stamp.current.rev}
          <div
            class="stamp"
            style:--stamp-color="var(--{stamp.current.value.color})"
            aria-hidden="true"
            in:stampIn
            out:fade={{ duration: 150 }}
          >
            {stamp.current.value.text}
          </div>
        {/key}
      {/if}
      <div class="deck-count">{strings.table.deckLeft(view.drawCount)}</div>
      {#if mustDraw && !dealing}
        <div class="bubble deck-hint" aria-hidden="true" in:popIn out:fade={{ duration: 150 }}>
          {strings.table.mustDraw}
        </div>
      {/if}
    </div>
    <div class="match-clock"><MatchClock ends={client.matchEnds} timeUp={view.timeUp} /></div>
    {#if bubble.current}
      {#key bubble.current.rev}
        <div
          class={['bubble', bubble.current.value === view.seat ? 'mine' : 'theirs']}
          aria-hidden="true"
          in:popIn
          out:fade={{ duration: 150 }}
        >
          {strings.table.call}
        </div>
      {/key}
    {/if}
  </div>

  <div class="bottom">
    <div class="status">
      <div class="message" aria-live="polite">
        {#key myTurn}
          <div class="turn" in:popIn>
            {myTurn ? strings.table.yourTurn : strings.table.turnOf(client.nameOf(view.turn))}
          </div>
        {/key}
        <div class="hint">{hint}</div>
      </div>
      {#if timer.value !== null}
        <div
          class={['timer', { urgent: timer.value <= 5 }]}
          role="img"
          aria-label={strings.table.timeLeft(timer.value)}
        >
          <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
            <circle
              cx="28"
              cy="28"
              r="23"
              fill="var(--white)"
              stroke="var(--white)"
              stroke-width="8"
            />
            <circle
              cx="28"
              cy="28"
              r="23"
              fill="none"
              stroke="var(--ink)"
              stroke-width="8"
              stroke-dasharray="{(ringLength * timer.value) / view.rules.timer} {ringLength}"
              stroke-linecap="round"
              transform="rotate(-90 28 28)"
            />
          </svg>
          <span>{timer.value}</span>
        </div>
      {/if}
      <p class="error" aria-live="assertive">
        {#if client.error}
          {#key client.error}
            <span in:popIn>{strings.errors[client.error]}</span>
          {/key}
        {/if}
      </p>
    </div>

    <ScrollFade class="hand-area">
      <div
        class={['hand', { dealing, 'my-turn': myTurn, last: lastCard.mine }]}
        style:--card-scale={size.hand / 82}
        role="group"
        aria-label={strings.table.yourHand}
        bind:this={hand}
      >
        {#each view.hand as card, index (card.id)}
          <button
            class={[
              'card',
              {
                playable: playable.has(card.id),
                selected: selected === card.id,
                lifted: drag?.card.id === card.id && drag.moving,
                dropped: dropped?.id === card.id,
                awaited: awaited.has(card.id),
              },
            ]}
            data-card={card.id}
            aria-label={cardLabel(card)}
            aria-pressed={selected === card.id}
            aria-disabled={!playable.has(card.id)}
            style:translate={dropped?.id === card.id ? `${dropped.x}px ${dropped.y}px` : undefined}
            onclick={() => click(card)}
            onpointerdown={(event) => grab(event, card)}
            onpointermove={move}
            onpointerup={release}
            onpointercancel={cancelDrag}
            style:--order={index}
            in:handCardIn={{
              order: Math.max(0, arrivals.indexOf(card.id)),
              flies: drawnBy(view.seat) > 0,
            }}
            out:sendCard={{ key: card.id }}
            animate:flip={{ duration: motion.flip }}
          >
            <Card {...cardProps(card)} width={size.hand} blink={(index * 1.7) % 4.6} />
          </button>
        {/each}
      </div>
    </ScrollFade>

    {#if drag?.moving}
      <div
        class="dragged"
        bind:this={ghost}
        style:left="{drag.left}px"
        style:top="{drag.top}px"
        style:translate="{drag.x - drag.startX}px {drag.y - drag.startY}px"
        aria-hidden="true"
      >
        <Card {...cardProps(drag.card)} width={size.hand} />
      </div>
    {/if}

    <div class="actions">
      <button
        class="button draw"
        disabled={!canDraw && !canKeep}
        aria-keyshortcuts="D"
        onclick={leftAction}
      >
        <Icon name={canKeep ? 'keep' : 'draw'} />
        {canKeep ? strings.table.keep : strings.table.draw}<span class="key">(D)</span>
      </button>
      {#if catchable !== null}
        <button
          class="button catch"
          aria-label={strings.table.catchPlayer(client.nameOf(catchable))}
          aria-keyshortcuts="S"
          onclick={rightAction}
        >
          <Icon name="catch" />
          {strings.table.catch}<span class="key">(S)</span>
        </button>
      {:else}
        <button
          class={['button', { pulse: calledBy === view.seat }]}
          disabled={!canCall}
          aria-keyshortcuts="S"
          onclick={rightAction}
        >
          <Icon name="call" />
          {strings.table.call}<span class="key">(S)</span>
        </button>
      {/if}
      <p class="keyboard-hint">{strings.table.keyboardHint}</p>
    </div>
  </div>

  <DrawnCards
    {flights}
    onLand={(landed) => (flights = flights.filter((flight) => flight !== landed))}
  />

  <dialog bind:this={menu} aria-label={strings.menu.title}>
    <ScrollFade direction="vertical">
      <div class="menu">
        {#if client.spectators > 0}
          <p class="spectators">{strings.watch.count(client.spectators)}</p>
        {/if}
        <button class="button-primary" onclick={() => menu.close()}>
          <Icon name="play" />
          {strings.menu.resume}
        </button>
        <button
          class="button"
          onclick={() => {
            menu.close();
            onHelp();
          }}
        >
          <Icon name="help" />
          {strings.menu.howToPlay}
        </button>
        <button
          class="button sound"
          role="switch"
          aria-checked={sound.on}
          onclick={() => setSound(!sound.on)}
        >
          <span class="switch-name"><Icon name="call" /> {strings.menu.sound}</span>
          <Toggle on={sound.on} />
        </button>
        <button
          class="button sound"
          role="switch"
          aria-checked={music.on}
          onclick={() => setMusic(!music.on)}
        >
          <span class="switch-name"><Icon name="music" /> {strings.menu.music}</span>
          <Toggle on={music.on} />
        </button>
        <button class="button" onclick={onExit}><Icon name="exit" /> {strings.menu.leave}</button>
      </div>
    </ScrollFade>
  </dialog>
</main>

<style>
  /* The table takes a tint of the active color and fades to the next one. */
  .table {
    padding: 24px 0;
    transition: --screen-bg 600ms ease;
  }

  .shake {
    animation: shake var(--hit) ease-out;
  }

  header {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 0 20px;
  }

  .tools {
    display: flex;
    flex: none;
    gap: 8px;
  }

  /* Beside two rows of players. */
  .tools.stacked {
    flex-direction: column;
    gap: 6px;
  }

  /* Three players or more: the others in a row, in seat order, with arrows for the turn order. */
  .players {
    display: flex;
    flex: 1 1 auto;
    min-width: 0;
    gap: 18px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .player {
    position: relative;
    display: flex;
    flex: 0 1 140px;
    flex-direction: column;
    align-items: center;
    min-width: 0;
    padding: 6px 4px;
    border: 3px solid transparent;
    border-radius: 20px;
    font-size: 13px;
    line-height: 17px;
    text-align: center;
  }

  /* An arrow between neighbours points the way the turn goes. */
  .player + .player::before {
    position: absolute;
    left: -17px;
    top: 18px;
    content: '›';
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 22px;
  }

  .reversed .player + .player::before {
    content: '‹';
  }

  .player.moving {
    border-color: var(--ink);
    background: var(--white);
    animation: your-go 320ms cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  .player.out {
    opacity: 0.55;
  }

  .player-name {
    max-width: 100%;
    margin-top: 4px;
    overflow: hidden;
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 16px;
    line-height: 20px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Someone on this player's team. */
  .player-name.mate {
    padding: 0 6px;
    border-radius: 8px;
    background: var(--ink);
    color: var(--white);
  }

  .player.last .player-count {
    padding: 0 8px;
    border-radius: 10px;
    background: var(--koral);
  }

  /* Each player is an initial and a small card with the number of cards, over the name. */
  .players.crowd {
    display: grid;
    grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
    gap: 4px 12px;
  }

  .crowd .player {
    display: grid;
    grid-template-columns: repeat(2, auto);
    justify-content: center;
    gap: 0 4px;
    padding: 2px;
    border-radius: 14px;
  }

  .crowd .player + .player::before {
    left: -13px;
    top: 4px;
  }

  .crowd .player-name {
    grid-row: 2;
    grid-column: 1 / -1;
    margin-top: 2px;
    font-size: 14px;
    line-height: 16px;
  }

  .crowd .player > :global(.avatar) {
    justify-self: end;
  }

  .crowd .player-count {
    place-self: center start;
    min-width: 20px;
    padding: 3px 0;
    border: 2px solid var(--ink);
    border-radius: 5px;
    background: var(--white);
    font-weight: 700;
    font-size: 14px;
  }

  .crowd .player.last .player-count {
    padding: 3px 0;
    border-radius: 5px;
    background: var(--koral);
  }

  /* Little room for each player, as with five to a row: the card laps over the initial. */
  .players.crowd.packed {
    column-gap: 8px;
  }

  .crowd.packed .player {
    gap: 0;
    padding-inline: 0;
    border-width: 2px;
  }

  .crowd.packed .player + .player::before {
    left: -10px;
    font-size: 18px;
  }

  .crowd.packed .player-count {
    margin-left: -6px;
  }

  @media (max-height: 599px) {
    .players.crowd {
      row-gap: 2px;
    }

    .crowd .player {
      padding: 0 2px;
    }

    .crowd .player-name {
      margin-top: 0;
    }
  }

  .opponent-cards.hidden {
    display: none;
  }

  .opponent {
    flex: 1 1 auto;
    font-size: 14px;
    line-height: 20px;
  }

  .name {
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 20px;
    line-height: 24px;
    transform-origin: left center;
  }

  .pulse {
    animation: pop var(--hit) ease-out;
  }

  /* The opponent holds their last card. */
  .name.last {
    display: inline-block;
    padding: 0 10px;
    border-radius: 12px;
    background: var(--koral);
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
  .dealing .opponent-card,
  .dealing .card {
    animation: deal 320ms cubic-bezier(0.2, 0.8, 0.3, 1.2) backwards;
    animation-delay: calc(var(--order) * 70ms);
  }

  @keyframes deal {
    from {
      transform: translate(-60px, -160px) scale(0.6);
      opacity: 0;
    }
  }

  .center {
    position: relative;
    display: flex;
    align-items: center;
    min-height: 110px;
  }

  /* The cards lie on a wooden table under a checked oilcloth. */
  .center::before {
    content: '';
    position: absolute;
    inset: 4px 0;
    border-block: 8px solid var(--wood-dark);
    background: var(--taplak);
    box-shadow: 0 6px 0 color-mix(in srgb, var(--ink) 14%, transparent);
  }

  .tense::before {
    animation: heartbeat 1.1s ease-in-out infinite;
  }

  @keyframes heartbeat {
    0%,
    25%,
    100% {
      scale: 1;
    }
    12% {
      scale: 1.02;
    }
    36% {
      scale: 1.012;
    }
    50% {
      scale: 1;
    }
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

  .notice {
    position: absolute;
    inset: -14px 0 auto;
    z-index: 2;
    display: flex;
    justify-content: center;
    pointer-events: none;
  }

  .notice span {
    padding: 8px 16px;
    border-radius: 20px;
    background: var(--ink);
    color: var(--white);
    font-weight: 700;
    font-size: 15px;
    line-height: 20px;
  }

  .stamp {
    position: absolute;
    left: 50%;
    top: 50%;
    z-index: 3;
    translate: -50% -50%;
    rotate: -8deg;
    padding: 4px 18px;
    border: 4px solid var(--ink);
    border-radius: 18px;
    background: var(--white);
    box-shadow: 6px 6px 0 var(--stamp-color);
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 40px;
    line-height: 48px;
    white-space: nowrap;
    pointer-events: none;
  }

  /* A speech bubble: the opponent's points up to them, yours points down to your hand. */
  .bubble {
    position: absolute;
    z-index: 3;
    padding: 6px 16px;
    border: 3px solid var(--ink);
    border-radius: 20px;
    background: var(--white);
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 24px;
    line-height: 30px;
    pointer-events: none;
  }

  .bubble::after {
    content: '';
    position: absolute;
    width: 14px;
    height: 14px;
    border: solid var(--ink);
    background: var(--white);
    rotate: 45deg;
  }

  .bubble.theirs {
    top: 0;
    left: 20px;
  }

  .bubble.theirs::after {
    top: -9px;
    left: 22px;
    border-width: 3px 0 0 3px;
  }

  .bubble.mine {
    right: 20px;
    bottom: 0;
  }

  .bubble.mine::after {
    right: 22px;
    bottom: -9px;
    border-width: 0 3px 3px 0;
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

  /* The hint takes the top left of the board, so a notice moves below it to the right. */
  .notice.beside-hint {
    top: 52px;
    justify-content: flex-end;
    padding-right: 8px;
  }

  .deck-count {
    position: absolute;
    left: 34px;
    top: 220px;
    padding: 1px 8px;
    border: 2px solid var(--ink);
    border-radius: 6px;
    background: var(--kunyit);
    font-weight: 700;
    font-size: 14px;
    line-height: 20px;
  }

  /* On the edge of the table, outside the board, so it keeps its size when the board shrinks. */
  .match-clock {
    position: absolute;
    right: 12px;
    bottom: 14px;
    z-index: 2;
  }

  .bottom {
    display: flex;
    flex-direction: column;
  }

  .status {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    /* Clear of the board's edge and its shadow below. */
    padding: 18px 20px 0;
  }

  /* A long hint wraps beside the timer rather than pushing it to a row of its own. The base
     width leaves room for the timer, but not for the error line, which goes below. */
  .message {
    flex: 1 1 60%;
    min-width: 0;
  }

  .turn {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 32px;
    line-height: 36px;
  }

  .hint {
    font-size: 15px;
    line-height: 20px;
  }

  @keyframes your-go {
    from {
      scale: 0.8;
    }
  }

  /* The last five seconds beat once a second. */
  .urgent {
    animation: hurry 1s ease-in-out infinite;
  }

  @keyframes hurry {
    15% {
      scale: 1.18;
    }
    30% {
      scale: 1;
    }
  }

  .timer circle {
    transition: stroke-dasharray 1s linear;
  }

  .timer {
    position: relative;
    flex: none;
    width: 56px;
    height: 56px;
  }

  .timer span {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 18px;
  }

  .error {
    flex-basis: 100%;
    min-height: 20px;
    font-weight: 600;
    font-size: 14px;
    line-height: 20px;
  }

  /* Cards overlap so at least 44 px of each stays visible; more than 7 scroll sideways. */
  .hand {
    display: flex;
    justify-content: safe center;
    height: calc(10px + 166px * var(--card-scale, 1));
    padding: 10px 20px 0;
  }

  /* 82 px wide at full size, with 8 px of border: 44 px stays out from under the next card. */
  .card {
    flex: none;
    align-self: flex-start;
    margin-left: calc(36px - 82px * var(--card-scale, 1));
    padding: 0;
    border: 4px solid var(--screen-bg);
    border-radius: 16px;
    background: transparent;
    translate: 0 calc(32px * var(--card-scale, 1));
    transition: translate 150ms;
  }

  .card:first-child {
    margin-left: 0;
  }

  .card.playable {
    border-color: var(--white);
    translate: 0 4px;
    /* Up and down belong to dragging the card; sideways still scrolls the hand. */
    touch-action: pan-x;
  }

  /* The card follows the finger; its place in the hand waits empty. */
  .card.lifted {
    opacity: 0;
  }

  /* A drawn card is still on its way from the deck. */
  .awaited {
    opacity: 0;
  }

  .card.dropped {
    animation: none !important;
    transition: none;
  }

  .dragged {
    position: fixed;
    z-index: 10;
    border: 4px solid var(--white);
    border-radius: 16px;
    rotate: -6deg;
    scale: 1.08;
    box-shadow: 0 12px 24px rgb(35 18 58 / 28%);
    pointer-events: none;
  }

  /* A card held over the table: the pile grows a little to take it. */
  .discard {
    transition: scale 150ms ease-out;
  }

  .target .discard {
    scale: 1.06;
  }

  .card.selected {
    border-color: var(--ink);
    translate: 0 -10px;
  }

  .card[aria-disabled='true'] {
    cursor: default;
  }

  /* On your turn the cards you can play bob gently, each a little after the one before. */
  .my-turn:not(.dealing) .card.playable:not(.selected) {
    animation: bob 1.4s ease-in-out infinite alternate;
    animation-delay: calc(var(--order) * -0.25s);
  }

  @keyframes bob {
    to {
      transform: translateY(-5px);
    }
  }

  /* Your last card glows, and still bobs when you can play it. */
  .last .card {
    animation: glow 1.1s ease-in-out infinite alternate;
  }

  .my-turn.last:not(.dealing) .card.playable:not(.selected) {
    animation:
      bob 1.4s ease-in-out infinite alternate,
      glow 1.1s ease-in-out infinite alternate;
  }

  @keyframes glow {
    to {
      box-shadow: 0 0 0 5px var(--koral);
    }
  }

  @media (hover: hover) {
    .card.playable:not(.selected):hover {
      translate: 0 -4px;
    }
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    padding: 0 20px;
  }

  .actions .button {
    flex: 1 1 0;
  }

  .draw {
    background-color: var(--kunyit);
  }

  .catch {
    background-color: var(--koral);
  }

  .key,
  .keyboard-hint {
    display: none;
  }

  /* Flex while closing too: with display only on [open], the closing animation would run on
     a block box and lose the gaps. */
  /* On a short screen, such as a phone on its side, the menu scrolls inside the dialog. */
  dialog {
    display: flex;
    flex-direction: column;
    width: min(350px, calc(100% - 40px));
    border: 5px solid var(--wood-dark);
    border-radius: 20px;
    padding: 0;
    overflow: hidden;
    background: var(--table);
  }

  .menu {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 20px;
  }

  @media (max-width: 340px) {
    .menu {
      padding: 12px 10px;
    }
  }

  dialog:not([open]) {
    display: none;
  }

  .spectators {
    font-weight: 600;
    font-size: 15px;
    text-align: center;
  }

  .switch-name {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .sound {
    justify-content: space-between;
    gap: 8px;
    padding: 0 12px 0 14px;
    font-size: min(20px, 5vw);
  }

  /* A phone's browser toolbars leave less than the 844 px design height: the spacing tightens,
     and the board in the middle shrinks with the height left (fitHeight), so the hand and its
     buttons fit without scrolling. The hand keeps its size, so every card still shows 44 px. */
  @media (max-width: 899px) and (max-height: 800px), (max-height: 599px) {
    .table {
      padding: 12px 0;
    }

    .opponent-cards {
      margin-top: 8px;
      zoom: 0.8;
    }

    .status {
      padding-top: 10px;
    }

    .turn {
      font-size: 28px;
      line-height: 32px;
    }

    .timer {
      width: 48px;
      height: 48px;
    }

    .timer svg {
      width: 100%;
      height: 100%;
    }
  }

  @media (max-height: 599px) {
    .table {
      padding: 4px 0 8px;
    }
  }

  /* Laptop: the same table, wider. Status, hand and buttons share the bottom row. */
  @media (min-width: 900px) and (min-height: 600px) {
    .table {
      min-height: 100dvh;
      max-width: none;
      padding: 32px 40px;
    }

    header {
      padding: 0;
    }

    .opponent {
      font-size: 16px;
      line-height: 22px;
    }

    .name {
      font-size: 24px;
      line-height: 28px;
    }

    .icon-button,
    .tools :global(.icon-button) {
      width: 56px;
      height: 56px;
      border-radius: 18px;
    }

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

    .center::before {
      inset: 12px 0;
      border: 8px solid var(--wood-dark);
      border-radius: 20px;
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

    .notice.beside-hint {
      top: -14px;
      justify-content: center;
      padding-right: 0;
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

    .bottom {
      flex-direction: row;
      align-items: flex-end;
      gap: 24px;
    }

    .status {
      flex: 0 0 200px;
      align-self: center;
      padding: 0;
    }

    .message {
      flex-basis: 100%;
    }

    .turn {
      font-size: 40px;
      line-height: 44px;
    }

    .hint {
      font-size: 16px;
      line-height: 23px;
    }

    /* The hand takes the free height, which keeps the buttons at the bottom. */
    .table :global(.hand-area) {
      flex: 1 1 auto;
    }

    .hand {
      height: 230px;
      padding: 20px 0 0;
    }

    .card {
      margin-left: -34px;
      border-width: 5px;
      border-radius: 24px;
      translate: 0 24px;
    }

    .card.playable {
      translate: 0 0;
    }

    .card.selected {
      translate: 0 -16px;
    }

    .actions {
      flex: 0 0 200px;
      flex-direction: column;
      padding: 0;
    }

    .actions .button {
      flex: none;
    }

    .key {
      display: inline;
    }

    .keyboard-hint {
      display: block;
      font-size: 15px;
      line-height: 20px;
    }
  }
</style>
