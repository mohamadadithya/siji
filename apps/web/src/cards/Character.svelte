<script lang="ts">
  import { cardArt, type Suit } from './cards';

  let { suit, size = 104 }: { suit: Suit; size?: number } = $props();
  // Taken from a number card without its background and digit, so the shape is not redrawn.
  const parts = $derived(cardArt(suit, '0').parts);
</script>

<svg width={size} height={size} viewBox="6 51 88 88" aria-hidden="true">
  {#each parts as p, index (index)}
    <path
      d={p.d}
      transform={p.t}
      fill={p.f}
      stroke={p.s}
      stroke-width={p.sw}
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  {/each}
</svg>
