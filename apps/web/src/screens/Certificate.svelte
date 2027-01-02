<script lang="ts">
  import {
    buildingCost,
    groupOf,
    isCity,
    ownedInGroup,
    properties,
    propertyAt,
    rentFor,
    topLevel,
    pawnPrice,
    redeemPrice,
    valueOf,
    type Market,
    type Seat,
  } from '@siji/engine';
  import type { Snippet } from 'svelte';
  import CellPicture from '../cards/CellPicture.svelte';
  import { cellName, cellNote } from '../lib/market';
  import { popIn } from '../lib/motion';
  import { strings } from '../strings';
  import Building from './Building.svelte';
  import Icon from './Icon.svelte';
  import ScrollFade from './ScrollFade.svelte';

  // Everything there is to know about a cell. Of a property that is its certificate: what every
  // stage costs and brings in, who has it, and the landmark of a city. What the player can do with
  // it goes below.
  let {
    market,
    cell,
    who,
    onClose,
    children,
  }: {
    market: Market;
    cell: number | null; // null: closed
    who: (seat: Seat) => string;
    onClose: () => void;
    children: Snippet;
  } = $props();

  const text = strings.trading;
  const words = text.certificate;
  let dialog: HTMLDialogElement;
  let place = $state(0); // what was open last, still there while it closes
  const shown = $derived(propertyAt(place));
  $effect.pre(() => {
    if (cell !== null) place = cell;
  });
  $effect(() => {
    if (cell === null) dialog.close();
    else if (!dialog.open) dialog.showModal();
  });

  const property = $derived(properties[shown]);
  const group = $derived(groupOf(shown) ?? 'sumatra');
  const landmark = $derived(text.landmarks[shown]);
  const owner = $derived(market.properties[shown]?.owner ?? null);
  const level = $derived(market.properties[shown]?.level ?? 0);
  const pawned = $derived(market.properties[shown]?.pawned ?? false);
  const owned = $derived(owner === null ? 0 : ownedInGroup(market, owner, shown));

  type Row = { name: string; stage?: number; cost?: number; rent: string; current: boolean };
  const rows = $derived.by((): Row[] => {
    if (isCity(shown)) {
      return text.stages.map((name, stage) => ({
        name,
        stage,
        cost: stage === 0 ? (property?.price ?? 0) : buildingCost(shown, stage),
        rent: text.coins(rentFor(shown, Math.max(1, owned), stage)),
        current: owner !== null && stage === level,
      }));
    }
    const places = properties.filter((other) => other.group === group);
    return places
      .map((_, index) => index + 1)
      .map((count) => ({
        name: words.places(count),
        rent: group === 'utility' ? words.diceRent(count) : text.coins(rentFor(shown, count)),
        current: owned === count,
      }));
  });
</script>

<dialog
  bind:this={dialog}
  aria-label={shown === -1 ? cellName(place) : words.title(cellName(place))}
  oncancel={onClose}
>
  <header class={shown === -1 ? null : `group-${group}`}>
    {#if shown !== -1}<p>{words.kind(text.groups[group])}</p>{/if}
    <h2>{cellName(place)}</h2>
  </header>
  <button class="close" aria-label={text.close} onclick={onClose}><Icon name="close" /></button>
  <ScrollFade direction="vertical">
    <div class="landmark">
      {#if level === topLevel}
        <Building property={shown} {level} seat={owner} size={84} />
      {:else}
        <CellPicture cell={place} size={84} />
      {/if}
      {#if landmark}
        <p><strong>{landmark.name}</strong>{landmark.fact}</p>
      {/if}
    </div>
    {#if owner !== null}
      {#key `${shown} ${owner} ${pawned}`}
        <span class={['stamp', { pawned }]} in:popIn>
          {pawned ? words.pawned : words.stamp(who(owner))}
        </span>
      {/key}
    {/if}
    {#if shown === -1}
      <p class="effect">{cellNote(market, place, who)}</p>
    {:else}
      <table>
        <thead>
          <tr>
            <th scope="col">{isCity(shown) ? words.stage : words.owned}</th>
            {#if isCity(shown)}<th scope="col">{words.cost}</th>{/if}
            <th scope="col">{words.rent}</th>
          </tr>
        </thead>
        <tbody>
          {#each rows as { name, stage = 0, cost, rent, current } (name)}
            <tr class={{ current }} aria-current={current ? 'true' : undefined}>
              <th scope="row">
                <span class="stage">
                  {name}
                  {#if stage > 0}<Building
                      property={shown}
                      level={stage}
                      seat={owner}
                      size={26}
                    />{/if}
                </span>
              </th>
              {#if cost !== undefined}<td>{text.coins(cost)}</td>{/if}
              <td>{rent}</td>
            </tr>
          {/each}
        </tbody>
      </table>
      {#if !isCity(shown)}
        <p class="note">{words.shares}</p>
      {:else}
        <p class="note">
          {words.perCity(text.groups[group])}
          {#if owned > 1}{words.counted(owned)}{/if}
        </p>
      {/if}
      <dl>
        <dt>{words.owner}</dt>
        <dd>{owner === null ? words.nobody : who(owner)}</dd>
        {#if owner === null}
          <dt>{words.price}</dt>
          <dd>{text.coins(property?.price ?? 0)}</dd>
        {:else}
          <dt>{words.value}</dt>
          <dd>{text.coins(valueOf(market, shown))}</dd>
          <dt>{pawned ? words.redeem : words.pawn}</dt>
          <dd>{text.coins(pawned ? redeemPrice(market, shown) : pawnPrice(market, shown))}</dd>
        {/if}
      </dl>
    {/if}
  </ScrollFade>
  {@render children()}
</dialog>

<style>
  dialog {
    flex-direction: column;
    gap: 12px;
    width: min(380px, calc(100% - 24px));
    max-height: calc(100dvh - 40px);
    overflow: visible;
    padding: 12px;
    border: 5px solid var(--wood-dark);
    border-radius: 20px;
    background: var(--cloth);
    color: var(--ink);
  }

  dialog[open] {
    display: flex;
  }

  header {
    flex: none;
    padding: 8px 12px 10px;
    border: var(--edge);
    border-radius: 12px;
    background: var(--group, var(--white));
    color: var(--on-group, var(--ink));
    text-align: center;
  }

  h2,
  p,
  dl,
  dd {
    margin: 0;
  }

  h2 {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 26px;
    line-height: 28px;
  }

  p,
  dl,
  table {
    font-size: 15px;
    line-height: 20px;
  }

  .landmark {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
  }

  .landmark > :global(svg) {
    flex: none;
  }

  /* Pressed on the paper by the bank. */
  .stamp {
    display: block;
    width: fit-content;
    margin: 4px 8px 4px auto;
    padding: 0 8px;
    border: 3px double currentcolor;
    border-radius: 8px;
    background: var(--cloth);
    color: var(--laut);
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 16px;
    line-height: 22px;
    rotate: -4deg;
  }

  .stamp.pawned {
    color: var(--terpal);
  }

  .stage {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  strong {
    display: block;
    font-size: 17px;
  }

  table {
    width: 100%;
    margin: 10px 0;
    border-collapse: collapse;
  }

  th,
  td {
    padding: 4px 8px;
    border-bottom: 1px solid color-mix(in srgb, var(--ink) 20%, transparent);
    text-align: right;
  }

  th:first-child {
    text-align: left;
  }

  tbody th {
    font-weight: 400;
  }

  .current {
    background: var(--kunyit);
  }

  .current > * {
    font-weight: 700;
  }

  .effect {
    margin: 10px 0;
    text-align: center;
  }

  .note {
    color: var(--ink-muted);
  }

  dl {
    display: grid;
    grid-template-columns: auto auto;
    justify-content: space-between;
    gap: 4px 12px;
    margin-top: 10px;
  }

  dd {
    font-weight: 700;
    text-align: right;
  }

  /* On the corner of the popup itself. */
  .close {
    position: absolute;
    top: -16px;
    right: -10px;
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    padding: 0;
    border: var(--edge);
    border-radius: 50%;
    background: var(--white);
    color: var(--ink);
  }

  /* 44 px to tap. */
  .close::before {
    content: '';
    position: absolute;
    inset: -6px;
  }
</style>
