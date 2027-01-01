<script lang="ts">
  import {
    cellCount,
    cellKind,
    rentOf,
    stallAt,
    stalls,
    type Market,
    type Seat,
  } from '@siji/engine';
  import type { Snippet } from 'svelte';
  import { cellName, cellNote, cellPlace, marketSide } from '../lib/market';
  import { strings } from '../strings';
  import Pawn from './Pawn.svelte';

  // The board of Siji Juragan: a ring of cells around an open middle, which `children` fills. It
  // takes the largest square of the box around it.
  let {
    market,
    out,
    who,
    nameOf = who,
    marked = new Set(),
    chosen = null,
    onPick,
    children,
  }: {
    market: Market;
    out: boolean[];
    who: (seat: Seat) => string; // may say "you"
    nameOf?: (seat: Seat) => string; // for the initial of an owner, the same as on their avatar
    marked?: Set<number>; // cells that this player can do something with
    chosen?: number | null;
    onPick?: (cell: number) => void;
    children: Snippet;
  } = $props();

  const text = strings.trading;
  const cells = Array.from({ length: cellCount }, (_, cell) => cell);
  // shortcut: stand-ins until the board has drawings of its own.
  const signs = {
    gate: '🏁',
    card: '🎁',
    security: '💰',
    rain: '🌧️',
    ride: '🚐',
    rest: '☕',
    guard: '👮',
  };
  let width = $state(0);
  let height = $state(0);
  const cellSize = $derived(Math.max(0, Math.floor(Math.min(width, height) / marketSide)));
  const roomy = $derived(cellSize >= 72);
  const tight = $derived(cellSize < 40);

  const visitors = (cell: number) =>
    market.seats.filter((seat) => !out[seat] && market.cells[seat] === cell);
  const stallOf = (cell: number) => {
    const stall = stallAt(cell);
    const { owner = null, level = 0 } = market.stalls[stall] ?? {};
    return { ...stalls[stall], owner, level, rent: rentOf(market, stall) };
  };
  function labelOf(cell: number) {
    const here = visitors(cell).map(who);
    return [
      cellName(cell),
      marked.has(cell) ? text.pickable : '',
      here.length > 0 ? text.here(strings.joinNames(here)) : '',
      cellNote(market, cell, who),
    ]
      .filter((part) => part !== '')
      .join(', ');
  }

  // Where the feet of a pawn are, in pixels. Pawns in one cell stand next to each other.
  function standOf(seat: Seat) {
    const cell = market.cells[seat] ?? 0;
    const { row, column } = cellPlace(cell);
    const together = visitors(cell);
    // To the right, clear of who owns the stall.
    const along = (together.indexOf(seat) + 0.9) / (together.length + 0.25);
    return { x: (column - 1 + along) * cellSize, y: (row - 0.06) * cellSize };
  }
</script>

<div class="room" bind:clientWidth={width} bind:clientHeight={height}>
  <div class={['board', { roomy, tight }]} style:--side={marketSide} style:--cell="{cellSize}px">
    <div class="ring" role="group" aria-label={text.board}>
      {#each cells as cell (cell)}
        {const place = $derived(cellPlace(cell))}
        {const kind = $derived(cellKind(cell))}
        {const stall = $derived(stallOf(cell))}
        <button
          type="button"
          class={[
            'cell',
            stall.color && `color-${stall.color}`,
            { marked: marked.has(cell), chosen: chosen === cell },
          ]}
          style:grid-row={place.row}
          style:grid-column={place.column}
          aria-label={labelOf(cell)}
          aria-pressed={chosen === cell}
          disabled={!onPick}
          onclick={() => onPick?.(cell)}
        >
          {#if roomy}<span class="name">{cellName(cell)}</span>{/if}
          {#if kind === 'stall'}
            <span class="number">{stall.owner === null ? stall.price : stall.rent}</span>
            {#if stall.owner !== null}
              <span class="sale">
                <span class="owner seat-{stall.owner}">
                  {nameOf(stall.owner).charAt(0).toUpperCase()}
                </span>
                {#each { length: stall.level }}<span class="level"></span>{/each}
              </span>
            {/if}
          {:else}
            <span class="picture">{signs[kind]}</span>
          {/if}
        </button>
      {/each}
    </div>
    <div class="middle">{@render children()}</div>
    {#each market.seats.filter((seat) => !out[seat]) as seat (seat)}
      {const stand = $derived(standOf(seat))}
      <span class="pawn" style:--x="{stand.x}px" style:--y="{stand.y}px">
        <Pawn
          {seat}
          size={cellSize * 0.6}
          mood={(market.soaked[seat] ?? 0) > 0 ? 'sleepy' : 'happy'}
        />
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
    position: relative;
    border-radius: 10px;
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

  .cell:disabled {
    opacity: 1;
  }

  .color-koral {
    background: var(--koral);
  }

  .color-kunyit {
    background: var(--kunyit);
  }

  .color-laut {
    background: var(--laut);
    color: var(--white);
  }

  .color-plum {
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
    line-height: 16px;
  }

  .picture {
    margin: auto;
    font-size: calc(var(--cell) * 0.45);
    line-height: 1;
  }

  .sale {
    position: absolute;
    bottom: 2px;
    left: 2px;
    display: flex;
    align-items: center;
    gap: 1px;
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

  .level {
    width: 6px;
    height: 12px;
    border: 1px solid var(--white);
    background: var(--ink);
  }

  .tight .cell {
    padding: 0;
    font-size: 14px;
    line-height: 16px;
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

  .roomy .owner {
    width: 24px;
    height: 24px;
    font-size: 16px;
  }

  .roomy .level {
    width: 9px;
    height: 18px;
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
    transition: transform 500ms ease-in-out;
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
