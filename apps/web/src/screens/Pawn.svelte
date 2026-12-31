<script lang="ts">
  import type { Seat } from '@siji/engine';

  // A pawn of Siji-do: a market seller in the player's color. Each color has headgear of its own,
  // so the players can also be told apart by shape. It stands on the bottom of its box.
  let {
    seat,
    size,
    mood = 'happy',
    covered = false,
    badge = '',
  }: {
    seat: Seat;
    size: number; // height
    mood?: 'happy' | 'sleepy' | 'surprised';
    covered?: boolean; // holds a food cover as a shield, so it cannot be kicked out again
    badge?: string; // the numbers of the pawns, or how many there are
  } = $props();

  // In the order of the seat colors; the game has four seats at most.
  const looks = [
    { body: '--laut', apron: '#9CC0FF', trim: '#1B4AA8', skin: '#F3C49A' },
    { body: '--koral', apron: '#FFD3C9', trim: '#C93C2B', skin: '#E3A673' },
    { body: '--kunyit', apron: '#FFF0C2', trim: '#E08F22', skin: '#F6D0A8' },
    { body: '--plum', apron: '#C9A3EE', trim: '#3D1A5E', skin: '#D9986A' },
  ] as const;
  const look = $derived(looks.find((_, index) => index === seat) ?? looks[0]);
</script>

<span class="pawn" aria-hidden="true">
  <svg viewBox="4 -14 92 134" height={size} width={(size * 92) / 134}>
    <path
      class="line"
      d="M50 60 C62 60 66 72 70 88 C73 98 84 100 84 109 Q84 117 74 117 H26 Q16 117 16 109 C16 100 27 98 30 88 C34 72 38 60 50 60 Z"
      fill="var({look.body})"
    />
    <path d="M39 76 H61 L66 101 Q50 108 34 101 Z" fill={look.apron} />
    <circle class="line" cx="50" cy="45" r="27" fill={look.skin} />
    {#if mood === 'sleepy'}
      <path class="line thin" d="M33 47 q6 6 12 0 M55 47 q6 6 12 0 M46 60 h8" fill="none" />
    {:else}
      <circle cx="39" cy="48" r="4.6" fill="var(--ink)" />
      <circle cx="61" cy="48" r="4.6" fill="var(--ink)" />
      {#if mood === 'surprised'}
        <ellipse cx="50" cy="60" rx="4.5" ry="6" fill="var(--ink)" />
      {:else}
        <path class="line thin" d="M43 56 Q50 64 57 56" fill="none" />
      {/if}
    {/if}

    {#if seat === 1}
      <!-- Caping: a wide straw hat. -->
      <path class="line" d="M50 -8 L94 33 Q50 46 6 33 Z" fill="#F0C98A" />
      <path d="M28 13 Q50 21 72 13" fill="none" stroke={look.trim} stroke-width="6" />
    {:else if seat === 2}
      <!-- A cook's hat. -->
      <path
        class="line"
        d="M27 33 V18 Q10 14 17 0 Q26 -12 38 -5 Q50 -16 62 -5 Q74 -12 83 0 Q90 14 73 18 V33 Q50 27 27 33 Z"
        fill="#FFFFFF"
      />
      <path d="M28 26 Q50 20 72 26" fill="none" stroke={look.trim} stroke-width="6" />
    {:else if seat === 3}
      <!-- A bun with a flower. -->
      <circle class="line" cx="50" cy="6" r="14" fill="var(--ink)" />
      <path
        class="line"
        d="M23 48 Q20 14 50 14 Q80 14 77 48 Q72 28 50 27 Q28 28 23 48 Z"
        fill="var(--ink)"
      />
      <circle cx="70" cy="17" r="9" fill="#FF8AD0" stroke="#FFFFFF" stroke-width="3" />
      <circle cx="70" cy="17" r="3" fill="#FFD977" />
    {:else}
      <!-- Blangkon: a batik headcloth with a knot. -->
      <path class="line" d="M22 40 Q22 10 52 10 Q80 12 79 40 Q50 28 22 40 Z" fill={look.trim} />
      <circle class="line" cx="84" cy="34" r="8" fill={look.trim} />
      <path d="M32 27 Q48 17 66 24" fill="none" stroke={look.apron} stroke-width="4" />
    {/if}

    {#if covered}
      <path class="line" d="M8 108 Q8 74 31 74 Q54 74 54 108 Z" fill="var(--wood)" />
      <path class="line thin" d="M31 75 Q18 86 18 107 M31 75 Q44 86 44 107" fill="none" />
      <circle class="line" cx="31" cy="71" r="4" fill="var(--wood)" />
    {/if}
  </svg>
  {#if badge}<span class="badge">{badge}</span>{/if}
</span>

<style>
  .pawn {
    position: relative;
    display: flex;
    flex: none;
  }

  .line {
    stroke: var(--ink);
    stroke-width: 5px;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .thin {
    stroke-width: 4px;
  }

  .badge {
    position: absolute;
    right: -5px;
    bottom: -2px;
    min-width: 15px;
    padding: 0 2px;
    border-radius: 6px;
    background: var(--ink);
    box-shadow: 0 0 0 1px var(--white);
    color: var(--white);
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 14px;
    line-height: 15px;
    text-align: center;
  }
</style>
