<script lang="ts">
  import { theme } from '../lib/theme.svelte';
  import { batikUrl } from './batik';
  import { calmCorner, cardArt, type CardFace, type CardSuit, type Part } from './cards';

  let {
    suit,
    face = '',
    width = 82,
    blink,
  }: {
    suit: CardSuit;
    face?: CardFace;
    width?: number;
    /** Seconds before the character first blinks; without it the eyes stay open. */
    blink?: number;
  } = $props();
  const art = $derived(cardArt(suit, face, theme.night));
  const unit = $derived(width / 100);
  const background = $derived.by(() => {
    const size = art.batik.width * unit;
    const cloth = `${batikUrl(art.batik)} 0 0 / ${size}px ${art.background}`;
    if (suit === 'back') return cloth;
    const { x, y, r } = calmCorner;
    return `radial-gradient(circle ${r * unit}px at ${x * unit}px ${y * unit}px, ${art.background} 78%, transparent), ${cloth}`;
  });

  // Each character's eyes go in a group of their own, in drawing order, so they blink together.
  const runs = $derived(
    art.parts.reduce<{ eyes: boolean; parts: Part[] }[]>((list, part) => {
      const eyes = part.eye === true;
      const last = list.at(-1);
      if (last?.eyes === eyes) last.parts.push(part);
      else list.push({ eyes, parts: [part] });
      return list;
    }, []),
  );
</script>

{#snippet shape(p: Part)}
  <path
    d={p.d}
    transform={p.t}
    fill={p.f}
    stroke={p.s}
    stroke-width={p.sw}
    stroke-linecap="round"
    stroke-linejoin="round"
  />
{/snippet}

<svg
  {width}
  height={Math.round(width * 1.45)}
  viewBox="0 0 100 145"
  role="img"
  aria-label={art.label}
  style:background
  style:border-radius="{Math.round(width * 0.13)}px"
  style:display="block"
>
  {#each runs as run, index (index)}
    {#if run.eyes && blink !== undefined}
      <g class="eyes" style:animation-delay="{blink}s">
        {#each run.parts as p, partIndex (partIndex)}{@render shape(p)}{/each}
      </g>
    {:else}
      {#each run.parts as p, partIndex (partIndex)}{@render shape(p)}{/each}
    {/if}
  {/each}
  {#if art.text}
    <text
      x={art.text.x}
      y={art.text.y}
      font-size={art.text.size}
      font-weight="800"
      font-family="'Baloo 2', sans-serif"
      text-anchor={art.text.anchor}
      fill={art.foreground}
    >
      {art.text.value}
    </text>
  {/if}
</svg>

<style>
  /* A quick blink every few seconds. */
  .eyes {
    transform-box: fill-box;
    transform-origin: center;
    animation: blink 4.6s infinite;
  }

  @keyframes blink {
    0%,
    94%,
    100% {
      transform: scaleY(1);
    }
    97% {
      transform: scaleY(0.1);
    }
  }
</style>
