<script lang="ts">
  import type { Card as EngineCard } from '@siji/engine';
  import Card from '../cards/Card.svelte';
  import { cardProps } from '../cards/fromEngine';
  import { runsOf } from '../lib/dishes';

  // The cards a player of Siji Nolak took. A run overlaps, as only its first card counts.
  let {
    cards,
    width,
    wrap = false,
  }: { cards: EngineCard[]; width: number; wrap?: boolean } = $props();
</script>

<div class={['dishes', { wrap }]} style:--overlap="{Math.round(width * -0.45)}px">
  {#each runsOf(cards) as run (run[0]?.id)}
    <div class="run">
      {#each run as card (card.id)}
        <div class="dish"><Card {...cardProps(card)} {width} /></div>
      {/each}
    </div>
  {/each}
</div>

<style>
  .dishes {
    display: flex;
    gap: 6px;
  }

  .wrap {
    flex-wrap: wrap;
  }

  .run {
    display: flex;
  }

  .dish {
    border-radius: 6px;
    box-shadow: 0 0 0 2px var(--white);
  }

  .dish + .dish {
    margin-left: var(--overlap);
  }
</style>
