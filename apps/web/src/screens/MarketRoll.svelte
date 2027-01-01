<script lang="ts">
  import { funds } from '@siji/engine';
  import { fade } from 'svelte/transition';
  import type { MarketStage } from '../lib/market-stage.svelte';
  import { popIn } from '../lib/motion';
  import { strings } from '../strings';
  import TumblingDice from './TumblingDice.svelte';

  // In the middle of the board while the dice tumble and the pawn walks.
  let {
    stage,
    dice,
    size = 52,
  }: { stage: MarketStage; dice: [number, number] | null; size?: number } = $props();

  const text = strings.trading;
  const isFund = $derived(funds.some((card) => card === stage.surprise));
</script>

<div class="dice">
  <TumblingDice dice={dice ?? [1, 1]} {size} tumbling={stage.frame?.kind === 'roll'} />
</div>
<div class="surprise">
  {#if stage.surprise}
    <div in:popIn out:fade={{ duration: 100 }}>
      <strong>{text.cells[isFund ? 'fund' : 'chance'].name}</strong>
      <p>{text.surprises[stage.surprise]}</p>
    </div>
  {/if}
</div>

<style>
  /* As large as the button to roll, so the dice stay in place. */
  .dice {
    flex: none;
    padding: 15px 19px;
  }

  .surprise {
    min-height: 64px;
  }

  .surprise > div {
    padding: 6px 8px;
    border: var(--edge);
    border-radius: 14px;
    background: var(--kunyit);
    color: var(--ink);
    font-size: 15px;
    line-height: 19px;
  }

  strong {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 18px;
    line-height: 20px;
  }

  p {
    margin: 0;
  }
</style>
