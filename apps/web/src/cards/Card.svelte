<script lang="ts">
  import { cardArt, type CardFace, type CardSuit } from './cards';

  let {
    suit,
    face = '',
    width = 82,
  }: { suit: CardSuit; face?: CardFace; width?: number } = $props();
  const art = $derived(cardArt(suit, face));
</script>

<svg
  {width}
  height={Math.round(width * 1.45)}
  viewBox="0 0 100 145"
  role="img"
  aria-label={art.label}
  style:background={art.background}
  style:border-radius="{Math.round(width * 0.13)}px"
  style:display="block"
>
  {#each art.parts as p, index (index)}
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
