<script lang="ts">
  import type { Plate } from '@siji/engine';
  import type { Snippet } from 'svelte';
  import Card from '../cards/Card.svelte';
  import { cardProps } from '../cards/fromEngine';
  import { popIn } from '../lib/motion';
  import { strings } from '../strings';

  // The plates on offer in Siji Nolak, each with its tea, and what the table puts below them.
  let {
    plates,
    width,
    below,
  }: { plates: Plate[]; width: number; below?: Snippet<[Plate, number]> } = $props();
</script>

<div class="plates" role="group" aria-label={strings.refusing.plates}>
  {#each plates as plate, index (plate.card.id)}
    <div class="plate" in:popIn>
      <div class="card">
        <Card {...cardProps(plate.card)} {width} blink={index * 1.7} />
        <span class="tea">{strings.refusing.tea(plate.tea)}</span>
      </div>
      {@render below?.(plate, index)}
    </div>
  {/each}
</div>

<style>
  .plates {
    display: flex;
    flex: 1 1 0;
    justify-content: center;
    gap: 12px;
    min-width: 0;
  }

  .plate {
    display: flex;
    flex: 0 1 200px;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    min-width: 0;
  }

  .card {
    position: relative;
    border-radius: 14px;
    box-shadow:
      0 0 0 3px var(--white),
      0 0 0 6px var(--ink);
    margin: 6px;
  }

  .tea {
    position: absolute;
    right: -14px;
    bottom: -4px;
    padding: 1px 8px;
    border: 2px solid var(--ink);
    border-radius: 10px;
    background: var(--kunyit);
    color: var(--ink);
    font-weight: 700;
    font-size: 14px;
    line-height: 20px;
    white-space: nowrap;
  }
</style>
