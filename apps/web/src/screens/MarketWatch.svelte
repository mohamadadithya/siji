<script lang="ts">
  import type { GameEvent, Market, Seat } from '@siji/engine';
  import { marketStage } from '../lib/market-stage.svelte';
  import MarketBoard from './MarketBoard.svelte';
  import MarketCenter from './MarketCenter.svelte';

  // The market without anything to tap, for spectators and for the example match.
  let {
    market,
    out,
    who,
    events,
    recent,
    dice,
  }: {
    market: Market;
    out: boolean[];
    who: (seat: Seat) => string;
    events: GameEvent[]; // of the latest update
    recent: GameEvent[][];
    dice: [number, number] | null;
  } = $props();

  const stage = marketStage(() => ({ market, events }));
</script>

<MarketBoard {market} {stage} {out} {who}>
  <MarketCenter lap={market.lap} {stage} {dice} {recent} {who} />
</MarketBoard>
