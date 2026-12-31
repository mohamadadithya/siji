<script lang="ts">
  import { theme } from '../lib/theme.svelte';
  import type { Mood } from './cards';
  import { snackParts, type Snack } from './snacks';

  let { suit, size = 104, mood = 'happy' }: { suit: Snack; size?: number; mood?: Mood } = $props();
  const parts = $derived(snackParts(suit, mood, { x: 0, y: 0.1, size: 1 }, theme.night));
</script>

<svg width={size} height={size} viewBox="-1.4 -1.4 2.8 2.8" aria-hidden="true">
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
