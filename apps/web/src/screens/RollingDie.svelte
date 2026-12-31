<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import type { Roll } from '../lib/game-client.svelte';
  import { reduced } from '../lib/motion';
  import { tumbleTime } from '../lib/walk';
  import { strings } from '../strings';
  import Die from './Die.svelte';

  // The die of Siji-do shows the last roll. With `onRoll` it is also the button that rolls it.
  let {
    rolled,
    used,
    canRoll = false,
    onRoll,
    rolling = $bindable(false),
  }: {
    rolled: Roll | null;
    used: boolean; // someone moved with it, so it is waiting for the next roll
    canRoll?: boolean;
    onRoll?: () => void;
    rolling?: boolean;
  } = $props();

  const text = strings.racing;
  const size = 64;
  const faceTime = 80;
  let face = $state(untrack(() => rolled?.die ?? 1));
  let faces: ReturnType<typeof setInterval> | undefined;
  let landing: ReturnType<typeof setTimeout> | undefined;
  let last = untrack(() => rolled);

  function showRoll() {
    clearInterval(faces);
    face = rolled?.die ?? 1;
  }
  function stop() {
    clearTimeout(landing);
    rolling = false;
    showRoll();
  }
  function tumble() {
    stop();
    if (reduced.current) return;
    rolling = true;
    const start = Date.now();
    // The number is there while the die is still up in the air, so it lands on it.
    faces = setInterval(() => {
      if (Date.now() - start >= tumbleTime * 0.4) showRoll();
      else face = (face % 6) + 1;
    }, faceTime);
    landing = setTimeout(stop, tumbleTime);
  }
  // Before the screen updates, so the number never shows ahead of the tumble.
  $effect.pre(() => {
    if (rolled === last) return;
    last = rolled;
    untrack(rolled ? tumble : stop);
  });
  onDestroy(() => {
    clearInterval(faces);
    clearTimeout(landing);
  });

  const label = $derived(rolling ? text.rolling : text.die(face));
</script>

{#if onRoll}
  <button
    type="button"
    class={['die', { rolling, ready: canRoll }]}
    disabled={!canRoll}
    aria-label={canRoll ? text.roll : label}
    aria-keyshortcuts="D"
    style:--tumble="{tumbleTime}ms"
    onclick={onRoll}
  >
    <span class="cube"><Die value={face} {size} /></span>
  </button>
{:else}
  <span
    class={['die', { rolling, used: used && !rolling }]}
    role="img"
    aria-label={label}
    style:--tumble="{tumbleTime}ms"
  >
    <span class="cube"><Die value={face} {size} /></span>
  </span>
{/if}

<style>
  .die {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 80px;
    height: 80px;
    padding: 0;
    border: 0;
    border-radius: 20px;
    background: transparent;
  }

  .cube {
    display: flex;
  }

  .used .cube {
    opacity: 0.45;
  }

  /* It is waiting for a tap. */
  .ready {
    border: 3px solid var(--ink);
    background: var(--kunyit);
    cursor: pointer;
  }

  .ready .cube {
    animation: wiggle 1.4s ease-in-out infinite;
  }

  .rolling .cube {
    animation: tumble var(--tumble) cubic-bezier(0.3, 0, 0.4, 1);
  }

  @keyframes wiggle {
    0%,
    60%,
    100% {
      rotate: 0deg;
    }

    70%,
    90% {
      rotate: -10deg;
    }

    80% {
      rotate: 10deg;
    }
  }

  /* Up in the air, two turns around, and one bounce. */
  @keyframes tumble {
    0% {
      transform: none;
    }

    45% {
      transform: translateY(-34px) rotate(400deg) scale(1.15);
    }

    75% {
      transform: translateY(0) rotate(720deg) scale(1);
    }

    87% {
      transform: translateY(-8px) rotate(720deg);
    }

    100% {
      transform: rotate(720deg);
    }
  }
</style>
