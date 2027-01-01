<script lang="ts">
  import type { GameEvent, Market, Seat } from '@siji/engine';
  import { marketStage } from '../lib/market-stage.svelte';
  import { strings } from '../strings';
  import MarketBoard from './MarketBoard.svelte';
  import MarketNews from './MarketNews.svelte';
  import MarketRoll from './MarketRoll.svelte';

  // The market without anything to tap, for spectators and for the example match.
  let {
    market,
    laps,
    out,
    who,
    events,
    recent,
    dice,
    lines = 3,
  }: {
    market: Market;
    laps: number;
    out: boolean[];
    who: (seat: Seat) => string;
    events: GameEvent[]; // of the latest update
    recent: GameEvent[][];
    dice: [number, number] | null;
    lines?: number;
  } = $props();

  const stage = marketStage(() => ({ market, events }));
</script>

<MarketBoard {market} {stage} {out} {who}>
  <div class="middle">
    <p>{strings.trading.lap(market.lap, laps)}</p>
    {#if stage.frame}
      <MarketRoll {stage} {dice} size={44} />
    {:else}
      <MarketNews {recent} {who} {dice} {lines} />
    {/if}
  </div>
</MarketBoard>

<style>
  .middle {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 8px;
    height: 100%;
    text-align: center;
  }

  p {
    margin: 0;
  }
</style>
