<script lang="ts">
  import type { GameEvent, Seat } from '@siji/engine';
  import { newsOf } from '../lib/market';
  import { strings } from '../strings';
  import Die from './Die.svelte';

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
  <div class="dice" role="img" aria-label={strings.trading.dice(...dice)}>
    {#each dice as value, index (index)}<Die {value} size={lines > 1 ? 44 : 26} />{/each}
  </div>
{/if}
<div class="news" aria-live="polite">
  {#each news as line, index (`${index} ${line}`)}<p class={{ old: index > 0 }}>{line}.</p>{/each}
</div>

<style>
  .dice {
    display: flex;
    justify-content: center;
    gap: 6px;
  }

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
