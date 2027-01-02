<script lang="ts">
  import { cellKind } from '@siji/engine';
  import { cellParts } from './market';

  // A cell of Siji Juragan. What can be bought is on a plate, so it stands out on any color.
  // A decoration: the name always goes with it.
  let { cell, size }: { cell: number; size: number } = $props();
</script>

<svg width={size} height={size} viewBox="-1.2 -1.2 2.4 2.4" aria-hidden="true">
  {#if cellKind(cell) === 'property'}
    <circle r="1.14" fill="var(--cloth)" stroke="var(--ink)" stroke-width="0.07" />
  {/if}
  {#each cellParts(cell) as part, index (index)}
    <path
      d={part.d}
      fill={part.f}
      stroke={part.s}
      stroke-width={part.sw}
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  {/each}
</svg>
