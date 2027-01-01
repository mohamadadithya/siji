<script lang="ts">
  import type { Card as EngineCard } from '@siji/engine';
  import { untrack } from 'svelte';
  import { flip } from 'svelte/animate';
  import { cubicOut } from 'svelte/easing';
  import { Tween } from 'svelte/motion';
  import { MediaQuery } from 'svelte/reactivity';
  import Card from '../cards/Card.svelte';
  import { cardLabel, cardProps } from '../cards/fromEngine';
  import { handCardIn, motion, popIn, sendCard } from '../lib/motion';
  import { strings } from '../strings';
  import ScrollFade from './ScrollFade.svelte';

  // The player's own cards. The table decides what a tap does; with `onDrop`, a card can also be
  // dragged onto the table.
  let {
    cards,
    width,
    playable,
    selected,
    partners = new Set(),
    myTurn,
    dealing,
    awaited = [],
    flies = false,
    onTap,
    onDrop,
    over = $bindable(false),
  }: {
    cards: EngineCard[];
    width: number;
    playable: Set<string>;
    selected: string[];
    partners?: Set<string>; // cards that go with the selected one
    myTurn: boolean;
    dealing: boolean;
    awaited?: string[]; // cards still on their way from the deck
    flies?: boolean; // new cards come from the deck, and need no motion of their own
    onTap: (card: EngineCard) => void;
    onDrop?: (card: EngineCard) => void;
    over?: boolean; // a card is held over the table
  } = $props();

  const reducedMotion = new MediaQuery('(prefers-reduced-motion: reduce)');
  let hand: HTMLDivElement;

  // A playable card can also be dragged up onto the table: let go above the hand and it is
  // played at once. A sideways move stays a scroll of the hand; let go lower and it goes back.
  type Drag = {
    card: EngineCard;
    button: HTMLElement;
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

  $effect(() => {
    over = overTable;
  });

  function grab(event: PointerEvent, card: EngineCard) {
    draggedJustNow = false;
    if (!onDrop || event.button !== 0 || !playable.has(card.id)) return;
    // A first finger means no other is down, so a drag still open has lost its end.
    if (drag && (drag.returning || !event.isPrimary)) return;
    const button = event.currentTarget as HTMLElement;
    const rect = button.getBoundingClientRect();
    drag = {
      card,
      button,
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
      drag.button.setPointerCapture(event.pointerId);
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
    const [shiftX = 0, shiftY = 0] = getComputedStyle(drag.button)
      .translate.split(' ')
      .map((value) => Number.parseFloat(value) || 0);
    dropped = {
      id: drag.card.id,
      x: shiftX + drag.x - drag.startX,
      y: shiftY + drag.y - drag.startY,
    };
    const card = drag.card;
    drag = null;
    onDrop?.(card);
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
    if (!drag) return;
    if (!ghost) {
      drag = null;
      return;
    }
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

  // The turn can end while a card is held, for example when the time runs out.
  $effect(() => {
    if (drag && !drag.returning && !playable.has(drag.card.id)) drag = null;
  });

  function click(card: EngineCard) {
    if (draggedJustNow) {
      draggedJustNow = false;
      return;
    }
    onTap(card);
  }

  // New cards in the hand arrive one after another. The ids seen before are kept outside the
  // reactive graph so only the latest update counts as new.
  let seenIds: string[] | null = null;
  const arrivals = $derived.by(() => {
    const ids = cards.map((card) => card.id);
    const fresh = seenIds ? ids.filter((id) => !seenIds?.includes(id)) : [];
    seenIds = ids;
    return fresh;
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

  $effect(() => {
    opening = false;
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

  // How far the hand is about to scroll, and the places of its cards with it.
  export const pendingScroll = () => revealingScroll() - hand.parentElement!.scrollLeft;
</script>

<!-- On the window: a fast finger leaves the card before it is captured, and a played card is gone. -->
<svelte:window onpointermove={move} onpointerup={release} onpointercancel={cancelDrag} />

<ScrollFade class="hand-area">
  <div
    class={['hand', { dealing, 'my-turn': myTurn, last: cards.length === 1 }]}
    style:--card-scale={width / 82}
    role="group"
    aria-label={strings.table.yourHand}
    bind:this={hand}
  >
    {#each cards as card, index (card.id)}
      <button
        class={[
          'card',
          {
            playable: playable.has(card.id),
            selected: selected.includes(card.id),
            lifted: drag?.card.id === card.id && drag.moving,
            dropped: dropped?.id === card.id,
            awaited: awaited.includes(card.id),
          },
        ]}
        data-card={card.id}
        aria-label={partners.has(card.id)
          ? strings.counting.partner(cardLabel(card))
          : cardLabel(card)}
        aria-pressed={selected.includes(card.id)}
        aria-disabled={!playable.has(card.id)}
        style:translate={dropped?.id === card.id ? `${dropped.x}px ${dropped.y}px` : undefined}
        onclick={() => click(card)}
        onpointerdown={(event) => grab(event, card)}
        style:--order={index}
        in:handCardIn={{
          order: Math.max(0, arrivals.indexOf(card.id)),
          flies,
        }}
        out:sendCard={{ key: card.id }}
        animate:flip={{ duration: motion.flip }}
      >
        <Card {...cardProps(card)} {width} blink={(index * 1.7) % 4.6} />
        {#if partners.has(card.id)}<span class="plus" in:popIn>+</span>{/if}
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
    <Card {...cardProps(drag.card)} {width} />
  </div>
{/if}

<style>
  /* At the start of a round, both hands are dealt from the deck, one card after another. */
  .dealing .card {
    animation: deal 320ms cubic-bezier(0.2, 0.8, 0.3, 1.2) backwards;
    animation-delay: calc(var(--order) * 70ms);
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

  .card:has(.plus) {
    position: relative;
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

  /* In the part of the card that shows from under the next one. */
  .plus {
    position: absolute;
    left: 5px;
    bottom: 6px;
    width: 26px;
    height: 26px;
    border: 2px solid var(--white);
    border-radius: 50%;
    background: var(--ink);
    color: var(--white);
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 22px;
    line-height: 23px;
    text-align: center;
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

  /* Laptop: the same table, wider. Status, hand and buttons share the bottom row. */
  @media (min-width: 900px) and (min-height: 600px) {
    /* The hand takes the free height, which keeps the buttons at the bottom. */
    :global(.hand-area) {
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
  }
</style>
