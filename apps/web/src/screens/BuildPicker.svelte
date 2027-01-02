<script lang="ts">
  import type { Action, Market, Seat } from '@siji/engine';
  import { propertyName } from '../lib/market';
  import { strings } from '../strings';
  import Building from './Building.svelte';
  import ScrollFade from './ScrollFade.svelte';

  // Every city this player can build in now, each with what its next stage costs and brings. The
  // marked cells of the board lead to the same choice.
  type Build = Extract<Action, { type: 'build' }>;
  let {
    market,
    seat,
    builds,
    labels,
    onMove,
  }: {
    market: Market;
    seat: Seat;
    builds: Build[];
    labels: (move: Action) => readonly string[];
    onMove: (move: Action) => void;
  } = $props();

  const text = strings.trading;
  let dialog: HTMLDialogElement;
  export const open = () => dialog.showModal();
  // Time may run out while it is open.
  const isOver = $derived(builds.length === 0);
  $effect(() => {
    if (isOver) dialog.close();
  });
</script>

<dialog bind:this={dialog} aria-label={text.buildTitle}>
  <h2>{text.buildTitle}</h2>
  <ScrollFade direction="vertical">
    <ul>
      {#each builds as move (move.property)}
        {const label = $derived(labels(move))}
        <li>
          <button class="button" onclick={() => onMove(move)}>
            <Building
              property={move.property}
              level={(market.properties[move.property]?.level ?? 0) + 1}
              {seat}
              size={44}
            />
            <span>
              {propertyName(move.property)}
              <small>{label[0]}</small>
              <small>{label[1]}</small>
            </span>
          </button>
        </li>
      {/each}
    </ul>
  </ScrollFade>
  <button class="button-primary" onclick={() => dialog.close()}>{text.close}</button>
</dialog>

<style>
  dialog {
    flex-direction: column;
    gap: 12px;
    width: min(440px, calc(100% - 24px));
    max-height: calc(100dvh - 40px);
    padding: 16px;
    border: 5px solid var(--wood-dark);
    border-radius: 20px;
    background: var(--cloth);
    color: var(--ink);
  }

  dialog[open] {
    display: flex;
  }

  h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 22px;
    line-height: 26px;
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin: 0;
    padding: 0 0 6px; /* the shadow of the last button */
    list-style: none;
  }

  .button {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 12px;
    width: 100%;
    min-height: 60px;
    padding: 4px 12px;
    font-size: 18px;
    line-height: 22px;
    text-align: left;
  }

  small {
    display: block;
    font-family: var(--font-body);
    font-weight: 400;
    font-size: 15px;
    line-height: 19px;
  }
</style>
