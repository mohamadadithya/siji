<script lang="ts">
  import type { GameEvent, Seat } from '@siji/engine';
  import { newsOf } from '../lib/market';
  import type { MarketStage } from '../lib/market-stage.svelte';
  import { strings } from '../strings';
  import MarketCards from './MarketCards.svelte';
  import TumblingDice from './TumblingDice.svelte';

  // The middle of the board. The dice have a place of their own, so they stay where they are
  // whatever there is to read below them.
  let {
    lap,
    stage,
    dice,
    recent,
    who,
    advice = null,
  }: {
    lap: number;
    stage: MarketStage;
    dice: [number, number] | null;
    recent: GameEvent[][];
    who: (seat: Seat) => string;
    advice?: string | null; // in place of the news
  } = $props();

  const isCovered = $derived(stage.surprise !== null || stage.payday !== null);
  // The latest thing that happened at the market.
  const news = $derived(
    recent.map((events) => newsOf(events, who)).findLast((line) => line !== null),
  );
</script>

<div class={['center', { covered: isCovered }]}>
  <p class="lap">{strings.trading.lap(lap)}</p>
  <TumblingDice dice={dice ?? [1, 1]} size={44} tumbling={stage.frame?.kind === 'roll'} />
  <div class="below">
    {#if advice}
      <p>{advice}</p>
    {:else if !stage.frame}
      <div class="news" aria-live="polite">
        {#if news}<p>{news}.</p>{/if}
      </div>
    {/if}
  </div>
  <MarketCards {stage} />
</div>

<style>
  /* In the middle with two lines of text. The smallest boards keep 90px for a long text. */
  .center {
    display: grid;
    grid-template-rows: max(0px, min(50% - 57px, 100% - 177px)) auto auto minmax(0, 1fr);
    grid-template-columns: minmax(0, 1fr);
    row-gap: 8px;
    height: 100%;
    text-align: center;
    font-size: 15px;
    line-height: 19px;
  }

  p {
    margin: 0;
  }

  .lap {
    grid-area: 2 / 1;
    font-weight: 700;
  }

  .center > :global(.dice) {
    grid-area: 3 / 1;
  }

  /* A card lies on top for a moment. */
  .covered > :is(.lap, .below, :global(.dice)) {
    visibility: hidden;
  }

  .below {
    grid-area: 4 / 1;
    overflow-y: auto;
  }

  .news {
    font-weight: 600;
    font-size: 14px;
    line-height: 18px;
  }
</style>
