<script lang="ts">
  let { value, size }: { value: number; size: number } = $props();

  // Where the pips are, on a grid of 3 by 3.
  const faces = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
</script>

<svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
  <rect
    x="2"
    y="2"
    width="36"
    height="36"
    rx="8"
    fill="var(--white)"
    stroke="var(--ink)"
    stroke-width="3"
  />
  {#each faces[value] ?? [] as pip (pip)}
    <circle cx={10 + (pip % 3) * 10} cy={10 + Math.floor(pip / 3) * 10} r="3.6" fill="var(--ink)" />
  {/each}
</svg>
