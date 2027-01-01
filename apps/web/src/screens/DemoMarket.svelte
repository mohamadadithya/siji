<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { MarketScene } from '../lib/demos';
  import { strings } from '../strings';
  import MarketWatch from './MarketWatch.svelte';

  // The picture of one scene of the Siji Juragan example: the real board, without buttons.
  let { scene, player }: { scene: MarketScene; player: Snippet<['me' | 'rival']> } = $props();

  const names = strings.howToPlay.demo;
  const roll = $derived(scene.events.find((event) => event.type === 'rolledDice'));
</script>

<div class="side">{@render player('rival')}</div>
<div class="table">
  <div class="board">
    <MarketWatch
      market={scene.market}
      laps={10}
      out={[false, false]}
      who={(seat) => (seat === 0 ? names.me : names.rival)}
      events={scene.events}
      recent={[scene.events]}
      dice={roll?.dice ?? null}
      lines={1}
    />
  </div>
</div>
<div class="side">{@render player('me')}</div>

<style>
  .side {
    display: flex;
    align-items: center;
    min-height: 56px;
    padding: 6px 12px;
  }

  .table {
    display: flex;
    justify-content: center;
    padding: 10px 6px;
    border-block: 6px solid var(--wood-dark);
    background: var(--taplak);
  }

  .board {
    width: min(100%, 360px);
    aspect-ratio: 1;
  }
</style>
