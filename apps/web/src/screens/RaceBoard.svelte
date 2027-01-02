<script lang="ts">
  import { homeSteps, inCart, type Race, type RaceMove, type Seat } from '@siji/engine';
  import { onDestroy, untrack } from 'svelte';
  import { popIn, reduced } from '../lib/motion';
  import {
    boardSide,
    countPawns,
    fortsOf,
    keyOf,
    placeOf,
    playerAt,
    standsOf,
    tilesOf,
    yardSpot,
    type Stand,
  } from '../lib/race';
  import { wide } from '../lib/table';
  import { cueOf, framesOf, type Frame } from '@siji/protocol/walk';
  import { strings } from '../strings';
  import Icon from './Icon.svelte';
  import Pawn from './Pawn.svelte';

  // The board of Siji-do: a cross with the yard of each player in a corner, and the middle where
  // the pawns come home. It fills the box around it. Pawns walk to where `race` has them.
  let {
    race,
    nameOf,
    seat = null,
    moves = [],
    labelOf,
    onPawn,
    onCue,
    walking = $bindable(false),
  }: {
    race: Race;
    nameOf: (seat: Seat) => string;
    seat?: Seat | null; // whose pawns can be tapped
    moves?: RaceMove[]; // what this player can do with the chosen die
    labelOf?: (pawn: number) => string;
    onPawn?: (pawn: number) => void;
    onCue?: (cue: NonNullable<ReturnType<typeof cueOf>>) => void; // for the sound
    walking?: boolean;
  } = $props();

  const text = strings.racing;
  const corners = [0, 1, 2, 3];
  let width = $state(0);
  let height = $state(0);
  const side = $derived(boardSide(race));
  const gap = $derived(race.arm > 4 ? 1 : 2);
  const cellSize = $derived(
    Math.max(0, Math.floor((Math.min(width, height) - gap * (side - 1)) / side)),
  );
  const pitch = $derived(cellSize + gap);

  let frame = $state.raw<Frame>(untrack(() => ({ race, time: 0, mover: null })));
  let queue: Frame[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  // A tab that was out of sight, or a slow phone, catches up at once.
  const mostFrames = 60;

  function follow(next: Race) {
    const last = queue.at(-1) ?? frame;
    if (last.race === next) return;
    const frames = framesOf(last.race, next);
    if (reduced.current || document.hidden || queue.length + frames.length > mostFrames) {
      queue = [{ race: next, time: 0, mover: null }];
      const cue = frames.map(cueOf).findLast((one) => one !== null);
      if (cue) onCue?.(cue);
    } else queue.push(...frames);
    if (!walking) advance();
  }
  function advance() {
    const next = queue.shift();
    walking = next !== undefined && next.time > 0;
    if (!next) return;
    frame = next;
    const cue = cueOf(next);
    if (cue) onCue?.(cue);
    if (next.time > 0) timer = setTimeout(advance, next.time);
    else advance();
  }
  $effect(() => {
    const next = race;
    untrack(() => follow(next));
  });
  onDestroy(() => clearTimeout(timer));

  const shown = $derived(frame.race);
  const stands = $derived(standsOf(shown));
  const tiles = $derived(tilesOf(race));
  const taken = $derived(
    new Set(
      shown.seats.flatMap((one) =>
        (shown.pawns[one] ?? []).flatMap(({ steps }) => {
          const place = placeOf(shown, one, steps);
          return place ? [keyOf(place)] : [];
        }),
      ),
    ),
  );
  const landings = $derived(
    moves.flatMap((move) => {
      const place = seat === null ? null : placeOf(race, seat, move.to);
      return place ? [{ ...move, place }] : [];
    }),
  );
  const isMovable = (stand: Stand) =>
    stand.seat === seat && moves.some(({ pawn }) => pawn === stand.pawn);
  const isKicked = (stand: Stand) =>
    moves.some(({ kicks }) =>
      kicks.some((one) => one.seat === stand.seat && one.pawn === stand.pawn),
    );
  const isMover = (stand: Stand) =>
    frame.mover?.seat === stand.seat && frame.mover.pawn === stand.pawn;
  function moodOf(stand: Stand) {
    if (shown.pawns[stand.seat]?.[stand.pawn]?.steps === inCart) return 'sleepy';
    return isKicked(stand) ? 'surprised' : 'happy';
  }

  const seatClass = (corner: number | null) => {
    const owner = corner === null ? undefined : playerAt(race, corner);
    return owner === undefined ? undefined : `seat-${owner}`;
  };

  const summary = $derived(
    race.seats
      .filter((one) => (race.pawns[one] ?? []).length > 0)
      .map((one) => {
        const left = (race.pawns[one] ?? [])
          .filter(({ steps }) => placeOf(race, one, steps) !== null)
          .map(({ steps }) => homeSteps(race) - steps);
        return text.places(nameOf(one), left);
      })
      .join('. '),
  );

  // Cells can be smaller than a finger, so a tap goes to the nearest pawn that can move, or to
  // the pawn that would land there.
  const reach = 40;
  function tapNearest(node: HTMLElement) {
    const tapped = (event: MouseEvent) => {
      if ((event.target as Element).closest('button')) return;
      const { left, top } = node.getBoundingClientRect();
      const [x, y] = [event.clientX - left, event.clientY - top];
      const spots = [
        ...stands
          .filter(isMovable)
          .map((one) => ({ pawn: one.pawn, x: one.x, y: one.y - one.size / 2 })),
        ...landings.map(({ pawn, place }) => ({
          pawn,
          x: place.column - 0.5,
          y: place.row - 0.5,
        })),
      ].map((spot) => ({
        pawn: spot.pawn,
        distance: Math.hypot(spot.x * pitch - x, spot.y * pitch - y),
      }));
      const [nearest] = spots.toSorted((one, other) => one.distance - other.distance);
      if (nearest && nearest.distance <= Math.max(reach, cellSize)) onPawn?.(nearest.pawn);
    };
    node.addEventListener('click', tapped);
    return () => node.removeEventListener('click', tapped);
  }
</script>

<div class="room" bind:clientWidth={width} bind:clientHeight={height}>
  <div
    class={['board', { small: cellSize < 30 }]}
    {@attach tapNearest}
    style:--side={side}
    style:--arm={race.arm}
    style:--cell="{cellSize}px"
    style:--gap="{gap}px"
    style:--spot="{race.arm * pitch * yardSpot}px"
    style:--time="{frame.time}ms"
  >
    <div class="cells" role="img" aria-label={summary}>
      {#each tiles as { place, key, kind, corner } (key)}
        {const lands = $derived(landings.filter((one) => keyOf(one.place) === key))}
        <div
          class={[
            'cell',
            seatClass(corner),
            {
              landing: lands.length > 0,
              kicks: lands.some(({ kicks }) => kicks.length > 0),
            },
          ]}
          style:grid-row={place.row}
          style:grid-column={place.column}
        >
          {#if !taken.has(key) && kind === 'star'}<span class="mark">★</span>{/if}
          {#if !taken.has(key) && kind === 'start' && corner !== null}
            <span class="mark" style:rotate="{corner * 90}deg">➜</span>
          {/if}
        </div>
      {/each}

      <div class="middle">
        {#each corners as corner (corner)}
          <div class={['home', `side-${corner}`, seatClass(corner)]}></div>
        {/each}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 0 L100 100 M100 0 L0 100" vector-effect="non-scaling-stroke" />
        </svg>
      </div>
    </div>

    {#each corners as corner (corner)}
      {const owner = $derived(playerAt(race, corner))}
      {const pawns = $derived(owner === undefined ? [] : (shown.pawns[owner] ?? []))}
      {#if owner === undefined || pawns.length === 0}
        <div class={['yard', `corner-${corner}`]}></div>
      {:else}
        {const count = $derived(countPawns(race, owner))}
        {const shout = $derived(race.shouts[owner] ?? false)}
        <div
          class={['yard', `corner-${corner}`, `seat-${owner}`]}
          role="img"
          aria-label={text.yard(nameOf(owner), count.inCart, count.home, shout)}
        >
          <div class="spots">
            {#each pawns as { steps }, pawn (pawn)}
              <span class="spot">
                {#if steps >= homeSteps(race)}
                  <span class="check" in:popIn><Icon name="check" /></span>
                {/if}
              </span>
            {/each}
            {#if shout}<span class="shout"><Icon name="call" /></span>{/if}
          </div>
        </div>
      {/if}
    {/each}

    <div class="pawns">
      {#each race.seats as one (one)}
        {const mine = $derived(one === seat)}
        <div
          class="team"
          role="group"
          aria-label={mine ? text.yourPawns : undefined}
          aria-hidden={!mine}
        >
          {#each stands
            .filter((stand) => stand.seat === one)
            .toSorted((a, b) => a.pawn - b.pawn) as stand (stand.pawn)}
            {const movable = $derived(isMovable(stand))}
            <button
              type="button"
              class={['pawn', { movable, mover: isMover(stand) }]}
              disabled={!movable}
              aria-label={labelOf?.(stand.pawn)}
              aria-keyshortcuts={mine ? String(stand.pawn + 1) : undefined}
              style:--x="{stand.x * pitch - gap / 2}px"
              style:--y="{stand.y * pitch - gap}px"
              style:z-index={isMover(stand) ? 1_000 : Math.round(stand.y * 10)}
              onclick={() => onPawn?.(stand.pawn)}
            >
              <span class="figure">
                <Pawn
                  seat={one}
                  size={stand.size * pitch}
                  mood={moodOf(stand)}
                  badge={mine && wide.current ? String(stand.pawn + 1) : ''}
                />
              </span>
            </button>
          {/each}
        </div>
      {/each}
      {#each fortsOf(shown) as { seat: owner, place } (`${owner} ${keyOf(place)}`)}
        <svg
          class="fort"
          viewBox="0 0 30 14"
          aria-hidden="true"
          style:color="var(--{['laut', 'koral', 'kunyit', 'plum'][owner]})"
          style:left="{(place.column - 0.5) * pitch - gap / 2}px"
          style:top="{place.row * pitch - gap}px"
          style:z-index={place.row * 10 + 1}
          in:popIn
        >
          <path d="M1.5 12.5V1.500h6v4h4.500v-4h6v4h4.500v-4h6v11z" />
        </svg>
      {/each}
    </div>
  </div>
</div>

<style>
  /* The pawns overlap each other, but never what lies over the board. */
  .room {
    isolation: isolate;
    display: grid;
    place-content: center;
    width: 100%;
    height: 100%;
    min-height: 0;
  }

  .board,
  .cells {
    display: grid;
    grid-template-rows: repeat(var(--side), var(--cell));
    grid-template-columns: repeat(var(--side), var(--cell));
    gap: var(--gap);
  }

  .board {
    position: relative;
    padding: 4px;
    margin: -4px;
    border-radius: 14px;
    background: var(--ink);
  }

  .cells {
    grid-area: 1 / 1 / -1 / -1;
  }

  .cell {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 0;
    min-height: 0;
    border-radius: 4px;
  }

  .small .cell {
    border-radius: 2px;
  }

  .cell:not([class*='seat-']),
  .home:not([class*='seat-']) {
    background: var(--white);
    color: var(--ink);
  }

  .mark {
    font-size: calc(var(--cell) * 0.62);
    line-height: 1;
  }

  /* Where a pawn would land with the chosen die; filled when it kicks someone out. */
  .cell.landing {
    z-index: 1;
    outline: 3px dashed var(--ink);
    outline-offset: -3px;
    box-shadow: inset 0 0 0 4px var(--white);
  }

  .small .cell.landing {
    outline-width: 2px;
    outline-offset: -2px;
    box-shadow: inset 0 0 0 3px var(--white);
  }

  .cell.kicks:not([class*='seat-']) {
    background: var(--koral);
  }

  .middle {
    position: relative;
    grid-area: calc(var(--arm) + 1) / calc(var(--arm) + 1) / span 3 / span 3;
    overflow: hidden;
    border-radius: 4px;
  }

  .middle svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .middle path {
    stroke: var(--ink);
    stroke-width: 2px;
  }

  /* The four sides meet in the middle. */
  .home {
    position: absolute;
    inset: 0;
  }

  .side-0 {
    clip-path: polygon(0 0, 50% 50%, 0 100%);
  }

  .side-1 {
    clip-path: polygon(0 0, 100% 0, 50% 50%);
  }

  .side-2 {
    clip-path: polygon(100% 0, 100% 100%, 50% 50%);
  }

  .side-3 {
    clip-path: polygon(0 100%, 50% 50%, 100% 100%);
  }

  .yard {
    display: grid;
    place-items: center;
    border-radius: 10px;
  }

  .yard:not([class*='seat-']) {
    background: var(--cloth);
  }

  .corner-0 {
    grid-area: 1 / 1 / span var(--arm) / span var(--arm);
  }

  .corner-1 {
    grid-area: 1 / calc(var(--arm) + 4) / span var(--arm) / span var(--arm);
  }

  .corner-2 {
    grid-area: calc(var(--arm) + 4) / calc(var(--arm) + 4) / span var(--arm) / span var(--arm);
  }

  .corner-3 {
    grid-area: calc(var(--arm) + 4) / 1 / span var(--arm) / span var(--arm);
  }

  .spots {
    position: relative;
    display: grid;
    grid-template-columns: repeat(2, var(--spot));
    grid-auto-rows: var(--spot);
    gap: calc(var(--spot) * 0.16);
    padding: calc(var(--spot) * 0.12);
    border-radius: 10px;
    background: var(--white);
    color: var(--ink);
  }

  .spot {
    display: flex;
    align-items: center;
    justify-content: center;
    border: 2px solid var(--ink-muted);
    border-radius: 50%;
  }

  .check {
    display: flex;
  }

  /* "Siji!" is still there to use. */
  .shout {
    position: absolute;
    top: 50%;
    left: 50%;
    z-index: 1;
    display: flex;
    padding: 1px;
    border: 2px solid var(--ink);
    border-radius: 50%;
    background: var(--kunyit);
    translate: -50% -50%;
  }

  .shout :global(svg),
  .check :global(svg) {
    width: clamp(10px, calc(var(--spot) * 0.42), 22px);
    height: clamp(10px, calc(var(--spot) * 0.42), 22px);
  }

  /* The pawns stand on top, so they can walk over the whole board. */
  .pawns {
    position: absolute;
    inset: 4px;
    pointer-events: none;
  }

  .team {
    display: contents;
  }

  .pawn {
    position: absolute;
    top: 0;
    left: 0;
    display: flex;
    padding: 0;
    border: 0;
    background: none;
    transform: translate(var(--x), var(--y)) translate(-50%, -100%);
    transition: transform var(--time) linear;
  }

  .pawn:enabled {
    cursor: pointer;
    pointer-events: auto;
  }

  /* A wall in front of two pawns that cannot be kicked. */
  .fort {
    position: absolute;
    width: calc(var(--cell) * 1.2);
    translate: -50% -88%;
  }

  .fort path {
    fill: currentcolor;
    stroke: var(--ink);
    stroke-width: 2.5px;
    stroke-linejoin: round;
  }

  .figure {
    position: relative;
    display: flex;
  }

  /* A hop for every cell. */
  .mover .figure {
    animation: hop var(--time) ease-in-out infinite;
  }

  @keyframes hop {
    50% {
      translate: 0 -28%;
    }
  }

  /* It can be tapped: a ring at its feet, and it bobs. */
  .movable .figure {
    animation: bob 700ms ease-in-out infinite;
  }

  .movable::before {
    position: absolute;
    bottom: -6%;
    left: -14%;
    width: 128%;
    height: 44%;
    border: 2px dashed var(--ink);
    border-radius: 50%;
    background: color-mix(in srgb, var(--white) 75%, transparent);
    content: '';
  }

  @keyframes bob {
    50% {
      translate: 0 -12%;
    }
  }
</style>
