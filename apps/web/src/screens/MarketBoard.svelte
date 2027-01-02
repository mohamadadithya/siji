<script lang="ts">
  import {
    cellCount,
    cellKind,
    rentOf,
    propertyAt,
    properties,
    topLevel,
    type Market,
    type Seat,
  } from '@siji/engine';
  import type { Snippet } from 'svelte';
  import CellPicture from '../cards/CellPicture.svelte';
  import { cellName, cellNote, cellPlace, marketSide } from '../lib/market';
  import type { MarketStage } from '../lib/market-stage.svelte';
  import { popIn } from '../lib/motion';
  import { initialOf } from '../lib/names';
  import { strings } from '../strings';
  import Building from './Building.svelte';
  import Icon from './Icon.svelte';
  import Pawn from './Pawn.svelte';

  // The board of Siji Juragan: a ring of cells around an open middle, which `children` fills. It
  // takes the largest square of the box around it.
  let {
    market,
    stage,
    out,
    who,
    nameOf = who,
    marked = new Set(),
    chosen = null,
    onPick,
    children,
  }: {
    market: Market;
    stage: MarketStage; // where the pawns are on their way
    out: boolean[];
    who: (seat: Seat) => string; // may say "you"
    nameOf?: (seat: Seat) => string; // for the initial of an owner, the same as on their avatar
    marked?: Set<number>; // cells that this player can do something with
    chosen?: number | null;
    onPick?: (cell: number) => void;
    children: Snippet;
  } = $props();

  const text = strings.trading;
  // On a laptop, in pixels.
  const awningHeight = 18;
  const nameLine = 15;
  const cells = Array.from({ length: cellCount }, (_, cell) => cell);
  let width = $state(0);
  let height = $state(0);
  const cellSize = $derived(Math.max(0, Math.floor(Math.min(width, height) / marketSide)));
  const roomy = $derived(cellSize >= 72);
  const tight = $derived(cellSize < 40);

  // The longest word has to fit in the cell, and so does the short name of a property on one line.
  const longest = (name: string) => Math.max(...name.split(' ').map((word) => word.length));
  const isOneLine = (cell: number) =>
    longest(cellName(cell)) === cellName(cell).length ||
    (cellKind(cell) === 'property' && cellName(cell).length <= 11);
  // What the awning and the name leave, so nothing ever covers the name.
  function roomUnderName(cell: number, owned: boolean) {
    const top = owned ? awningHeight + 3 : 5;
    return cellSize - top - (isOneLine(cell) ? 1 : 2) * nameLine - 9;
  }
  const pictureSize = (cell: number, owned: boolean) =>
    roomy ? Math.min(cellSize * 0.4, roomUnderName(cell, owned)) : cellSize * 0.8;
  const buildingSize = (cell: number) => (roomy ? roomUnderName(cell, true) : cellSize * 0.8);

  const standing = (cells: number[], cell: number) =>
    market.seats.filter((seat) => !out[seat] && cells[seat] === cell);
  const propertyOf = (cell: number) => {
    const property = propertyAt(cell);
    const { owner = null, level = 0, pawned = false } = market.properties[property] ?? {};
    return { ...properties[property], owner, level, pawned, rent: rentOf(market, property) };
  };
  function labelOf(cell: number) {
    const here = standing(market.cells, cell).map(who);
    return [
      cellName(cell),
      marked.has(cell) ? text.pickable : '',
      here.length > 0 ? text.here(strings.joinNames(here)) : '',
      cellNote(market, cell, who),
    ]
      .filter((part) => part !== '')
      .join(', ');
  }

  const settleTime = 200; // to make room for another pawn
  function moodOf(seat: Seat, moving: boolean) {
    if (moving && stage.frame?.kind === 'jail') return 'surprised';
    return !moving && (market.jailed[seat] ?? 0) > 0 ? 'sleepy' : 'happy';
  }

  // Where the feet of a pawn are, in pixels. Pawns in one cell stand next to each other.
  function standOf(seat: Seat) {
    const cell = stage.cells[seat] ?? 0;
    const { row, column } = cellPlace(cell);
    const together = standing(stage.cells, cell);
    // To the right, clear of who owns the property.
    const along = (together.indexOf(seat) + 0.9) / (together.length + 0.25);
    return { x: (column - 1 + along) * cellSize, y: (row - 0.06) * cellSize };
  }
</script>

<div class="room" bind:clientWidth={width} bind:clientHeight={height}>
  <div
    class={['board', { roomy, tight }]}
    style:--side={marketSide}
    style:--cell="{cellSize}px"
    style:--awning="{awningHeight}px"
    style:--name-line="{nameLine}px"
  >
    <div class="ring" role="group" aria-label={text.board}>
      {#each cells as cell (cell)}
        {const place = $derived(cellPlace(cell))}
        {const kind = $derived(cellKind(cell))}
        {const property = $derived(propertyOf(cell))}
        <button
          type="button"
          class={[
            'cell',
            property.group && `group-${property.group}`,
            property.owner !== null && 'owned',
            kind === 'property' && property.owner === null && 'vacant',
            cell % (marketSide - 1) === 0 && `corner-${cell / (marketSide - 1)}`,
            property.pawned && 'pawned',
            property.level > 0 && property.level < topLevel && 'built',
            { marked: marked.has(cell), chosen: chosen === cell },
          ]}
          style:grid-row={place.row}
          style:grid-column={place.column}
          aria-label={labelOf(cell)}
          aria-pressed={chosen === cell}
          disabled={!onPick}
          onclick={() => onPick?.(cell)}
        >
          {#if property.owner !== null}<span class="awning seat-{property.owner}"></span>{/if}
          {#if roomy}
            <span
              class={[
                'name',
                {
                  long:
                    longest(cellName(cell)) > 8 ||
                    (isOneLine(cell) && cellName(cell).includes(' ')),
                  'one-line': isOneLine(cell),
                },
              ]}
            >
              {cellName(cell)}
            </span>
          {/if}
          <!-- A house or a hotel stands in the place of the city; the landmark is its picture. -->
          {#if property.level > 0 && property.level < topLevel}
            {#key property.level}
              <span class="building" in:popIn>
                <Building level={property.level} seat={property.owner} size={buildingSize(cell)} />
              </span>
            {/key}
          {:else}
            <span class="picture">
              <CellPicture
                {cell}
                size={pictureSize(cell, property.owner !== null)}
                built={property.level === topLevel}
              />
            </span>
          {/if}
          {#if kind === 'property'}
            {#if roomy && !property.pawned}
              <span class="number">
                {text.tag(property.owner === null ? (property.price ?? 0) : property.rent)}
              </span>
            {/if}
            {#if property.owner !== null}
              <span class="sale" in:popIn>
                <span class="owner seat-{property.owner}">
                  {initialOf(nameOf(property.owner))}
                </span>
              </span>
              {#if property.pawned}
                <span class="lock" in:popIn><Icon name="lock" size={14} /></span>
              {/if}
            {/if}
          {/if}
        </button>
      {/each}
    </div>
    <div class="middle">{@render children()}</div>
    {#each market.seats.filter((seat) => !out[seat]) as seat (seat)}
      {const stand = $derived(standOf(seat))}
      {const moving = $derived(stage.frame?.seat === seat ? stage.frame : null)}
      <span
        class={['pawn', { walking: moving?.kind === 'step' }]}
        style:--x="{stand.x}px"
        style:--y="{stand.y}px"
        style:--time="{moving?.time ?? settleTime}ms"
      >
        <span class="figure">
          <Pawn
            {seat}
            size={cellSize * (roomy ? 0.43 : 0.7)}
            mood={moodOf(seat, moving !== null)}
          />
        </span>
      </span>
    {/each}
  </div>
</div>

<style>
  .room {
    isolation: isolate;
    display: grid;
    place-content: center;
    width: 100%;
    height: 100%;
    min-height: 0;
  }

  .board,
  .ring {
    display: grid;
    grid-template-rows: repeat(var(--side), var(--cell));
    grid-template-columns: repeat(var(--side), var(--cell));
  }

  .board {
    --round: 12px;
    --round-inside: 9px; /* what the border of 3 px leaves */

    position: relative;
    border-radius: var(--round);
    outline: 3px solid var(--ink);
    background: var(--cloth);
    color: var(--ink);
  }

  .ring {
    grid-area: 1 / 1 / -1 / -1;
  }

  /* No gaps, so a tap always lands on a cell. */
  .cell {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 0;
    min-height: 0;
    padding: 2px;
    border: 1px solid var(--ink);
    border-radius: 0;
    background: var(--white);
    color: var(--ink);
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 15px;
    line-height: 17px;
  }

  /* The corners of the board: the start at the bottom right, and on clockwise. */
  .corner-0 {
    border-bottom-right-radius: var(--round-inside);
  }

  .corner-1 {
    border-bottom-left-radius: var(--round-inside);
  }

  .corner-2 {
    border-top-left-radius: var(--round-inside);
  }

  .corner-3 {
    border-top-right-radius: var(--round-inside);
  }

  .cell:disabled {
    opacity: 1;
  }

  .group-koral {
    background: var(--koral);
  }

  .group-kunyit {
    background: var(--kunyit);
  }

  .group-laut {
    background: var(--laut);
    color: var(--white);
  }

  .group-plum {
    background: var(--plum);
    color: var(--white);
  }

  .marked {
    z-index: 1;
    outline: 3px dashed var(--ink);
    outline-offset: -3px;
    box-shadow: inset 0 0 0 5px var(--white);
    animation: beckon 1.2s ease-in-out infinite;
  }

  @keyframes beckon {
    50% {
      scale: 1.08;
    }
  }

  /* A thinner line on a phone, so what stands on the cell stays in sight. */
  .board:not(.roomy) .marked {
    outline-width: 2px;
    outline-offset: -2px;
    box-shadow: inset 0 0 0 2px var(--white);
  }

  .chosen {
    z-index: 2;
    outline: 4px solid var(--ink);
    outline-offset: -2px;
    box-shadow: inset 0 0 0 5px var(--white);
  }

  .name {
    font-family: var(--font-body);
    font-weight: 700;
    font-size: 14px;
    line-height: var(--name-line);
  }

  .one-line {
    white-space: nowrap;
  }

  .long {
    font-size: clamp(12px, calc(var(--cell) * 0.165), 14px);
    letter-spacing: -0.02em;
  }

  .picture {
    display: flex;
    margin: auto;
  }

  /* A property with an owner has an awning in their color. */
  .awning {
    position: absolute;
    inset: 0 0 auto;
    height: 8px;
    border-bottom: 2px solid var(--ink);
    background-image: repeating-linear-gradient(90deg, transparent 0 6px, var(--white) 6px 12px);
  }

  .owned .picture {
    padding-top: 6px;
  }

  /* A price tag. */
  .number {
    position: absolute;
    right: 2px;
    bottom: 2px;
    padding: 0 4px;
    border: 1px solid var(--ink);
    border-radius: 6px;
    background: var(--white);
    color: var(--ink);
    font-size: 14px;
    line-height: 18px;
    white-space: nowrap;
  }

  .sale {
    position: absolute;
    bottom: 1px;
    left: 1px;
    display: flex;
    align-items: center;
    gap: 1px;
    padding-right: 1px;
    border-radius: 9px;
    background: var(--white);
    color: var(--ink);
  }

  .owner {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 19px;
    height: 19px;
    border: 2px solid var(--white);
    border-radius: 50%;
    box-shadow: 0 0 0 1px var(--ink);
    font-size: 14px;
    line-height: 1;
  }

  /* A shape for each player as well, for names with the same initial. */
  .owner.seat-1 {
    border-radius: 3px;
  }

  .owner.seat-2 {
    border-radius: 50% 50% 3px 3px;
  }

  .owner.seat-3 {
    border-radius: 50% 3px;
  }

  .building {
    position: absolute;
    right: 2px;
    bottom: 1px;
    display: flex;
    transform-origin: bottom;
  }

  /* On a phone the initial of the owner makes room for the building. */
  .built .sale {
    inset: -1px auto auto -1px;
    padding: 0;
  }

  .built .owner {
    width: 17px;
    height: 17px;
    border-width: 1px;
  }

  /* No rent until it is paid back. */
  .pawned .picture,
  .pawned .building {
    filter: grayscale(1);
    opacity: 0.55;
  }

  .lock {
    position: absolute;
    top: 1px;
    right: 1px;
    display: flex;
    padding: 2px;
    border: 1px solid var(--ink);
    border-radius: 50%;
    background: var(--white);
    color: var(--ink);
  }

  .tight .cell {
    padding: 0;
  }

  .tight .owner {
    width: 17px;
    height: 17px;
    border-width: 1px;
  }

  .roomy .cell {
    padding: 4px;
    font-size: 20px;
    line-height: 22px;
  }

  /* On a laptop the awning carries the owner and the rent, so the name stays in sight. */
  .roomy .awning {
    height: var(--awning);
  }

  .roomy .owned {
    padding-top: calc(var(--awning) + 2px);
  }

  .roomy .sale {
    inset: 0 auto auto 1px;
    padding: 0;
  }

  .roomy .owner {
    width: 16px;
    height: 16px;
    border-width: 1px;
  }

  .roomy .owned .number {
    top: 0;
    bottom: auto;
    line-height: 14px;
  }

  .roomy .lock {
    top: 0;
    padding: 0;
  }

  /* Next to the price tag, which is at the bottom until someone owns the cell. */
  .roomy .picture {
    margin: auto 0 1px;
    padding: 0;
  }

  .roomy .vacant .picture {
    margin-right: auto;
  }

  .roomy .building {
    position: static;
    margin: auto 0 1px;
  }

  .middle {
    grid-area: 2 / 2 / -2 / -2;
    min-width: 0;
    min-height: 0;
    padding: 6px;
  }

  .pawn {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 3;
    pointer-events: none;
    transform: translate(var(--x), var(--y)) translate(-50%, -100%);
    transition: transform var(--time) linear;
  }

  .figure {
    display: flex;
  }

  /* A hop for every cell. */
  .walking .figure {
    animation: hop var(--time) ease-in-out infinite;
  }

  @keyframes hop {
    50% {
      translate: 0 -24%;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .pawn {
      transition: none;
    }

    .marked {
      animation: none;
    }
  }
</style>
