<script lang="ts">
  import type { ShelfCard } from '@siji/engine';
  import { flip } from 'svelte/animate';
  import Card from '../cards/Card.svelte';
  import { cardLabel, cardProps } from '../cards/fromEngine';
  import { motion, receiveCard } from '../lib/motion';
  import { strings } from '../strings';

  // The open cards in the middle of Siji Ngitung, each with the cards matched to it this turn.
  let {
    shelf,
    width,
    columns = 3,
    targets,
    onPick,
  }: {
    shelf: ShelfCard[];
    width: number; // of a card
    columns?: number;
    targets?: Set<string>; // cards that fit what is selected; the others then step back
    onPick?: (id: string) => void; // left out for someone who only watches
  } = $props();

  const fits = (id: string) => targets?.has(id) ?? false;
  const label = ({ card, matched }: ShelfCard) =>
    matched.length === 0
      ? cardLabel(card)
      : strings.counting.matchedWith(cardLabel(card), strings.joinNames(matched.map(cardLabel)));
</script>

<div class="shelf" role="group" aria-label={strings.counting.shelf} style:--columns={columns}>
  {#each shelf as spot, index (spot.card.id)}
    <div
      class="spot"
      in:receiveCard={{ key: spot.card.id }}
      animate:flip={{ duration: motion.flip }}
    >
      {#if onPick}
        <button
          class={[
            'card',
            { fits: fits(spot.card.id), apart: (targets?.size ?? 0) > 0 && !fits(spot.card.id) },
          ]}
          aria-label={label(spot)}
          aria-disabled={!fits(spot.card.id)}
          aria-keyshortcuts={String(index + 1)}
          onclick={() => fits(spot.card.id) && onPick(spot.card.id)}
        >
          {@render cards(spot, index)}
        </button>
      {:else}
        <div class="card" role="img" aria-label={label(spot)}>{@render cards(spot, index)}</div>
      {/if}
    </div>
  {/each}
</div>

{#snippet cards({ card, matched }: ShelfCard, index: number)}
  <Card {...cardProps(card)} {width} blink={(index * 1.3) % 4.6} />
  {#if matched.length > 0}
    <span class="matched">
      {#each matched as one (one.id)}
        <span in:receiveCard={{ key: one.id }}>
          <Card {...cardProps(one)} width={width * 0.48} />
        </span>
      {/each}
    </span>
  {/if}
{/snippet}

<style>
  /* A tray of light wood. Its frame and gaps are counted in lib/counting.ts. */
  .shelf {
    display: grid;
    grid-template-columns: repeat(var(--columns), auto);
    justify-content: center;
    gap: 4px;
    padding: 4px;
    border: 5px solid var(--wood-edge);
    border-radius: 18px;
    background:
      repeating-linear-gradient(178deg, transparent 0 12px, var(--wood-grain) 12px 14px),
      var(--wood);
  }

  .card {
    position: relative;
    display: block;
    padding: 0;
    border: 3px solid var(--white);
    border-radius: 14px;
    background: transparent;
    transition:
      opacity 150ms,
      translate 150ms;
  }

  .card[aria-disabled='true'] {
    cursor: default;
  }

  .card.apart {
    opacity: 0.45;
  }

  .card.fits {
    border-color: var(--ink);
    box-shadow: 0 0 0 4px var(--kunyit);
    animation: bob 0.7s ease-in-out infinite alternate;
  }

  .card.fits:focus-visible {
    box-shadow:
      0 0 0 2px var(--white),
      0 0 0 8px var(--ink);
  }

  /* The matched cards lie on the lower half, so every number stays readable. */
  .matched {
    position: absolute;
    inset: auto 0 2px;
    display: flex;
    justify-content: center;
    gap: 2px;
  }

  .matched span {
    border-radius: 6px;
    outline: 2px solid var(--white);
  }
</style>
