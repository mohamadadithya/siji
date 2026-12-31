<script lang="ts">
  import type { Rules } from '@siji/engine';
  import { theme } from '../lib/theme.svelte';
  import { logoParts } from './logos';

  // A decoration: the name of the game always stands beside it.
  let { game, size = 48 }: { game: Rules['game']; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
  {#each logoParts(game, theme.night) as p, index (index)}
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
