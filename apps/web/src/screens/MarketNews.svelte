<script lang="ts">
  import type { GameEvent, Seat } from '@siji/engine';
  import { newsOf } from '../lib/market';
  import TumblingDice from './TumblingDice.svelte';

  // The last roll and what happened lately at the market, the latest first.
  let {
    recent,
    who,
    dice = null,
    lines = 1,
  }: {
    recent: GameEvent[][];
    who: (seat: Seat) => string;
    dice?: [number, number] | null;
    lines?: number;
  } = $props();

  const news = $derived(
    recent
      .map((events) => newsOf(events, who))
      .filter((line) => line !== null)
      .slice(-lines)
      .reverse(),
  );
</script>

{#if dice}
  <TumblingDice {dice} size={lines > 1 ? 44 : 26} />
{/if}
<div class="news" aria-live="polite">
  {#each news as line, index (`${index} ${line}`)}<p class={{ old: index > 0 }}>{line}.</p>{/each}
</div>

<style>
  .news {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-weight: 600;
    font-size: 14px;
    line-height: 18px;
  }

  .old {
    color: var(--ink-muted);
  }
</style>
