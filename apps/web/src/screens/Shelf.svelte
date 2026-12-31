<script lang="ts">
  import type { ShelfCard } from '@siji/engine';
  import { flip } from 'svelte/animate';
  import Card from '../cards/Card.svelte';
  import { cardLabel, cardProps } from '../cards/fromEngine';
  import { motion, receiveCard, shelfCardIn, shelfCardOut } from '../lib/motion';
  import { strings } from '../strings';

  // The open cards in the middle of Siji Ngitung, each with the cards matched to it this turn.
  let {
    shelf,
    width,
    columns = 3,
    targets,
    dealing = false,
    awaited = [],
    flown = [],
    onPick,
  }: {
    shelf: ShelfCard[];
    width: number; // of a card
    columns?: number;
    targets?: Set<string>; // cards that fit what is selected; the others then step back
    dealing?: boolean;
    awaited?: string[]; // cards still on their way from the deck
    flown?: string[]; // cards from the deck, which need no motion of their own
    onPick?: (id: string) => void; // left out for someone who only watches
  } = $props();

  const fits = (id: string) => targets?.has(id) ?? false;

  // Svelte measures the cards that leave after the new ones are in, when the grid has already
  // moved. So their places are read here, before the shelf changes.
  let board: HTMLElement | undefined;
  let places = new Map<string | undefined, DOMRect>();
  $effect.pre(() => {
    void shelf;
    const spots = board?.querySelectorAll<HTMLElement>('[data-shelf]') ?? [];
    places = new Map([...spots].map((spot) => [spot.dataset.shelf, spot.getBoundingClientRect()]));
  });

  const label = ({ card, matched }: ShelfCard) =>
    matched.length === 0
      ? cardLabel(card)
      : strings.counting.matchedWith(cardLabel(card), strings.joinNames(matched.map(cardLabel)));
</script>

<div
  class={['shelf', { dealing }]}
  role="group"
  aria-label={strings.counting.shelf}
  style:--columns={columns}
  bind:this={board}
>
  {#each shelf as spot, index (spot.card.id)}
    <div
      class={['spot', { awaited: awaited.includes(spot.card.id) }]}
      data-shelf={spot.card.id}
      style:--order={index}
      in:shelfCardIn={{ key: spot.card.id, flies: flown.includes(spot.card.id) }}
      out:shelfCardOut={{ place: () => places.get(spot.card.id) }}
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
  <!-- Not inside an if: a card would skip its flight when the block around it is new too. -->
  <span class="matched">
    {#each matched as one (one.id)}
      <span in:receiveCard={{ key: one.id }}>
        <Card {...cardProps(one)} width={width * 0.48} />
      </span>
    {/each}
  </span>
{/snippet}

<style>
  /* A tray of light wood. Its frame and gaps are counted in lib/counting.ts. */
  .shelf {
    position: relative;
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

  /* A card that leaves is lifted out of the grid, and moved from this corner to its old place. */
  .spot {
    z-index: 1;
    top: 0;
    left: 0;
  }

  .awaited {
    opacity: 0;
  }

  .dealing .spot {
    animation: deal 320ms cubic-bezier(0.2, 0.8, 0.3, 1.2) backwards;
    animation-delay: calc(var(--order) * 70ms);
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
