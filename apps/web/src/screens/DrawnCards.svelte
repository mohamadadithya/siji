<script lang="ts" module>
  import type { Card as EngineCard } from '@siji/engine';

  // One drawn card on its way from the deck. Positions are the middle of the card, in pixels
  // from the corner of the table.
  export type Flight = {
    id: string;
    card: EngineCard | null; // null: someone else's card, so only its back shows
    width: number;
    x: number;
    y: number;
    from: { x: number; y: number; scale: number };
    delay: number;
    target: string; // what waits hidden for this card to land
  };
</script>

<script lang="ts">
  import Card from '../cards/Card.svelte';
  import { cardProps } from '../cards/fromEngine';
  import { flyFromDeck } from '../lib/motion';

  let { flights, onLand }: { flights: Flight[]; onLand: (flight: Flight) => void } = $props();
</script>

{#each flights as flight (flight.id)}
  <div
    class="flight"
    style:left="{flight.x}px"
    style:top="{flight.y}px"
    aria-hidden="true"
    in:flyFromDeck={{
      x: flight.from.x - flight.x,
      y: flight.from.y - flight.y,
      scale: flight.from.scale,
      delay: flight.delay,
      turns: flight.card !== null,
    }}
    onintroend={() => onLand(flight)}
  >
    {#if flight.card}
      <div class="face"><Card {...cardProps(flight.card)} width={flight.width} /></div>
      <div class="face back"><Card suit="back" width={flight.width} /></div>
    {:else}
      <Card suit="back" width={flight.width} />
    {/if}
  </div>
{/each}

<style>
  .flight {
    position: absolute;
    z-index: 5;
    transform: translate(-50%, -50%);
    transform-style: preserve-3d;
    pointer-events: none;
  }

  .face {
    backface-visibility: hidden;
  }

  .back {
    position: absolute;
    inset: 0;
    transform: rotateY(180deg);
  }
</style>
