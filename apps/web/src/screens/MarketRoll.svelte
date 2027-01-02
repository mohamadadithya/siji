<script lang="ts">
  import { funds } from '@siji/engine';
  import { fade } from 'svelte/transition';
  import { chanceCell, fundCell } from '../lib/market';
  import type { MarketStage } from '../lib/market-stage.svelte';
  import CellPicture from '../cards/CellPicture.svelte';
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
  const surprise = $derived(stage.surprise && text.surprises[stage.surprise]);
</script>

<div class="dice">
  <TumblingDice dice={dice ?? [1, 1]} {size} tumbling={stage.frame?.kind === 'roll'} />
</div>
<!-- One after the other, in the same place: what the gate pays, and the card. -->
<div class="news">
  {#if surprise}
    <div class={['card', isFund ? 'fund' : 'chance']} in:popIn out:fade={{ duration: 100 }}>
      <CellPicture cell={isFund ? fundCell : chanceCell} size={44} />
      <div>
        <span class="deck">{text.cells[isFund ? 'fund' : 'chance'].name}</span>
        <strong>{surprise.name}</strong>
        <p>{surprise.text}</p>
      </div>
    </div>
  {:else if stage.payday}
    {const { amount, installment } = $derived(stage.payday)}
    <div class="card" in:popIn out:fade={{ duration: 100 }}>
      <CellPicture cell={0} size={44} />
      <div>
        <strong>{text.payday.title}</strong>
        <p>{text.payday.text(amount)}</p>
        {#if installment > 0}<p>{text.payday.installment(installment)}</p>{/if}
      </div>
    </div>
  {/if}
</div>

<style>
  /* As large as the button to roll, so the dice stay in place. */
  .dice {
    flex: none;
    padding: 15px 19px;
  }

  .news {
    display: grid;
    min-height: 110px;
  }

  .card {
    grid-area: 1 / 1;
    display: flex;
    align-items: center;
    align-self: start;
    justify-self: center;
    gap: 8px;
    width: min(100%, 300px);
    padding: 8px 10px;
    border: var(--edge);
    border-radius: 14px;
    background: var(--white);
    box-shadow: var(--lift);
    color: var(--ink);
    font-size: 15px;
    line-height: 19px;
    text-align: left;
  }

  .card > :global(svg) {
    flex: none;
  }

  .chance {
    background: var(--koral-pale);
  }

  .fund {
    background: var(--kunyit-light);
  }

  .deck {
    font-weight: 600;
    font-size: 14px;
    line-height: 16px;
  }

  strong {
    display: block;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 18px;
    line-height: 20px;
  }

  p {
    margin: 0;
  }
</style>
