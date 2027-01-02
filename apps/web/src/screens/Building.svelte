<script lang="ts">
  import { topLevel, type Seat } from '@siji/engine';

  // What stands on a city in Siji Juragan: a house, a hotel, or a monument for the landmark, in
  // the color of its owner. Seen from a corner above, with the light from the left. A decoration:
  // what it is always goes with it in words.
  let { level, seat = null, size }: { level: number; seat?: Seat | null; size: number } = $props();

  // The seat colors of the avatars; the game has four seats at most.
  const colors = ['--laut', '--koral', '--kunyit', '--plum'];
  const color = $derived(`var(${seat === null ? '--terpal' : (colors[seat] ?? '--terpal')})`);
  // A white edge around the whole building, so it stands out on a cell of any color.
  const outlines = {
    house: 'M16 33 L2 26 L2.8 16 L9 9 L15 2.5 L17 1.5 L23 2.5 L28.7 15.4 L30 26 Z',
    hotel: 'M16 33 L3 26.5 L7 22 V5.5 L16 1 L25 5.5 V22 L29 26.5 Z',
    monument: 'M16 33 L3 26.5 V23 L13 15 L14 7 L12.5 5 L16 0 L19.5 5 L18 7 L19 15 L29 23 V26.5 Z',
  };
  const kind = $derived.by(() => {
    if (level === topLevel) return 'monument';
    return level === 1 ? 'house' : 'hotel';
  });

  // A window of the hotel. Both walls meet at x = 16 and go up half a step for every step away.
  function pane(x: number, up: number) {
    const ground = (at: number) => 29 - Math.abs(16 - at) / 2 - up;
    return `M${x} ${ground(x)} L${x + 2.2} ${ground(x + 2.2)} v-3 L${x} ${ground(x) - 3} Z`;
  }
  const floors = [9, 13.5];
  const lit = floors.flatMap((up) => [9, 12.6].map((x) => pane(x, up))).join(' ');
  const dim = [3.5, ...floors].flatMap((up) => [17.2, 20.8].map((x) => pane(x, up))).join(' ');
</script>

<svg width={size} height={size} viewBox="0 0 32 34" aria-hidden="true" style:--seat={color}>
  <path class="edge" d={outlines[kind]} />
  {#if kind === 'house'}
    <path class="grass" d="M16 32.5 L2 25.5 L16 18.5 L30 25.5 Z" />
    <path class="wall" d="M5 23.5 V14.5 L10.5 8.5 L16 20 V29 Z" />
    <path class="wall-shade" d="M16 29 V20 L27 14.5 V23.5 Z" />
    <path class="door" d="M8.6 25.3 L12.2 27.1 V20.6 L8.6 18.8 Z" />
    <path class="glass" d="M19.2 25.2 L23.8 22.9 V19.3 L19.2 21.6 Z" />
    <path class="wall" d="M15 2.5 L17 3.5 V9 H15 Z" />
    <path class="wall-shade" d="M17 3.5 L19 2.5 V8 L17 9 Z" />
    <path class="roof" d="M9 9.2 L22.5 2.5 L28.7 15.4 L15.2 22.1 Z" />
    <path class="roof-shade" d="M9 9.2 L2.8 16 L3.6 17.8 L9.1 11.9 L14 23 L15.2 22.1 Z" />
  {:else if kind === 'hotel'}
    <path class="grass" d="M16 32.5 L3 26 L16 19.5 L29 26 Z" />
    <path class="wall" d="M8 25 V7 L16 11 V29 Z" />
    <path class="wall-shade" d="M16 29 V11 L24 7 V25 Z" />
    <path class="bare glass" d={lit} />
    <path class="bare glass-shade" d={dim} />
    <path class="door" d="M10.5 26.2 L14 28 V23.5 L10.5 21.7 Z" />
    <path class="roof" d="M8 21 L16 25 L14.5 26.6 L6.5 22.6 Z" />
    <path class="roof-shade" d="M7 5.5 L16 10 V13 L7 8.5 Z M16 10 L25 5.5 V8.5 L16 13 Z" />
    <path class="roof" d="M16 1 L25 5.5 L16 10 L7 5.5 Z" />
  {:else}
    <path class="roof-shade" d="M3 23 L16 29.5 L29 23 V26 L16 32.5 L3 26 Z" />
    <path class="roof" d="M16 16.5 L29 23 L16 29.5 L3 23 Z" />
    <path class="wall" d="M9.5 19.5 L16 22.8 V26.3 L9.5 23 Z" />
    <path class="wall-shade" d="M16 22.8 L22.5 19.5 V23 L16 26.3 Z" />
    <path class="wall" d="M16 16.2 L22.5 19.5 L16 22.8 L9.5 19.5 Z" />
    <path class="gold" d="M12.5 19 L14.2 7 L16 8 V20.8 Z" />
    <path class="gold-shade" d="M16 20.8 V8 L17.8 7 L19.5 19 Z" />
    <path class="roof" d="M16 0.5 Q20.5 5 17.8 7 L16 8 L14.2 7 Q11.5 5 16 0.5 Z" />
  {/if}
</svg>

<style>
  svg {
    flex: none;
    overflow: visible;
  }

  path {
    stroke: var(--ink);
    stroke-width: 1.2;
    stroke-linejoin: round;
  }

  .edge {
    fill: var(--white);
    stroke: var(--white);
    stroke-width: 4;
  }

  .grass {
    fill: var(--avatar-lime);
  }

  .wall {
    fill: var(--white);
  }

  .wall-shade {
    fill: var(--wood);
  }

  .roof {
    fill: var(--seat);
  }

  .roof-shade {
    fill: color-mix(in srgb, var(--seat) 65%, var(--ink));
  }

  .gold {
    fill: var(--kunyit-light);
  }

  .gold-shade {
    fill: var(--kunyit);
  }

  .door {
    fill: var(--wood-dark);
  }

  .glass {
    fill: var(--laut-light);
  }

  .glass-shade {
    fill: var(--laut);
  }

  .bare {
    stroke: none;
  }
</style>
