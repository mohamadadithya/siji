<script lang="ts">
  import type { PlayerView, Seat } from '@siji/engine';
  import type { Snippet } from 'svelte';
  import { fade } from 'svelte/transition';
  import { fitHeight } from '../lib/fit';
  import { flash } from '../lib/flash.svelte';
  import type { GameClient } from '../lib/game-client.svelte';
  import { motion, popIn } from '../lib/motion';
  import { holdsLast } from '../lib/table';
  import { strings } from '../strings';
  import MatchClock from './MatchClock.svelte';

  // The cloth in the middle of a table, with the cards of the game on it. `height`: what the
  // cards are drawn for; on a short phone they zoom out to fit (--fit). Without it they fit by
  // themselves.
  let {
    view,
    client,
    height,
    clockOnEdge = false,
    children,
  }: {
    view: PlayerView;
    client: GameClient;
    height?: number;
    clockOnEdge?: boolean;
    children: Snippet;
  } = $props();

  // The last card makes the board beat like a heart.
  const tense = $derived(view.handCounts.some((_, seat) => holdsLast(view, seat as Seat)));
  // Saying Siji shows as a speech bubble on the caller's side of the table.
  const bubble = flash(
    () => view.rev,
    () => client.events.find((event) => event.type === 'called')?.seat ?? null,
    motion.notice,
  );
</script>

<div class={['center fit-region', { tense }]} {@attach height !== undefined && fitHeight(height)}>
  {@render children()}
  <div class={['match-clock', { 'on-edge': clockOnEdge }]}>
    <MatchClock ends={client.matchEnds} timeUp={view.timeUp} />
  </div>
  {#if bubble.current}
    {#key bubble.current.rev}
      <div
        class={['speech', bubble.current.value === view.seat ? 'mine' : 'theirs']}
        aria-hidden="true"
        in:popIn
        out:fade={{ duration: 150 }}
      >
        {strings.table.call}
      </div>
    {/key}
  {/if}
</div>

<style>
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

  .speech.theirs {
    top: 0;
    left: 20px;
  }

  .speech.theirs::after {
    top: -9px;
    left: 22px;
    border-width: 3px 0 0 3px;
  }

  .speech.mine {
    right: 20px;
    bottom: 0;
  }

  .speech.mine::after {
    right: 22px;
    bottom: -9px;
    border-width: 0 3px 3px 0;
  }

  /* On the edge of the table, outside the board, so it keeps its size when the board shrinks. */
  .match-clock {
    position: absolute;
    right: 12px;
    bottom: 14px;
    z-index: 2;
  }

  /* Laptop: the same table, wider. Status, hand and buttons share the bottom row. */
  /* Half over the edge of the table, beside the turn timer. */
  @media (max-width: 899px), (max-height: 599px) {
    .match-clock.on-edge {
      right: 88px;
      bottom: -14px;
    }
  }

  @media (min-width: 900px) and (min-height: 600px) {
    .center::before {
      inset: 12px 0;
      border: 8px solid var(--wood-dark);
      border-radius: 20px;
    }
  }
</style>
