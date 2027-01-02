<script lang="ts">
  import type { PlayerView } from '@siji/engine';
  import { phaseTime } from '@siji/protocol';
  import { secondsLeft } from '../lib/countdown.svelte';
  import type { GameClient } from '../lib/game-client.svelte';
  import { popIn } from '../lib/motion';
  import { strings } from '../strings';

  // Whose turn it is, what they can do, and the time they have for it.
  let {
    view,
    client,
    hint,
    title,
    hintLines = 1,
  }: {
    view: PlayerView;
    client: GameClient;
    hint: string;
    title?: string; // instead of whose turn it is
    hintLines?: number; // room to keep, so a hint that changes does not move the table
  } = $props();

  const ringLength = 145; // circumference of the timer ring, r = 23
  const myTurn = $derived(view.turn === view.seat);
  const words = $derived(
    title ?? (myTurn ? strings.table.yourTurn : strings.table.turnOf(client.nameOf(view.turn))),
  );
  const timer = secondsLeft(() => client.deadline);
  // Not always the turn timer: the answer to a swap has a limit of its own.
  const fullTime = $derived((phaseTime(view.rules, view.phase) ?? 0) / 1_000);
</script>

<div class="status">
  <div class="message" aria-live="polite">
    {#key title ?? myTurn}
      <div class="turn" in:popIn style:--length={words.length}>{words}</div>
    {/key}
    <div class="hint" style:min-height="{hintLines}lh">{hint}</div>
  </div>
  {#if timer.value !== null}
    <div
      class={['timer', { urgent: timer.value <= 5 }]}
      role="img"
      aria-label={strings.table.timeLeft(timer.value)}
    >
      <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
        <circle cx="28" cy="28" r="23" fill="var(--white)" stroke="var(--white)" stroke-width="8" />
        <circle
          cx="28"
          cy="28"
          r="23"
          fill="none"
          stroke="var(--ink)"
          stroke-width="8"
          stroke-dasharray="{(ringLength * timer.value) /
            (fullTime || timer.value || 1)} {ringLength}"
          stroke-linecap="round"
          transform="rotate(-90 28 28)"
        />
      </svg>
      <span>{timer.value}</span>
    </div>
  {/if}
  <p class="error" aria-live="assertive">
    {#if client.error}
      {#key client.error}
        <span in:popIn>{strings.errors[client.error]}</span>
      {/key}
    {/if}
  </p>
</div>

<style>
  .status {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    /* Clear of the board's edge and its shadow below. */
    padding: 18px 20px 0;
  }

  /* A long hint wraps beside the timer rather than pushing it to a row of its own. The base
     width leaves room for the timer, but not for the error line, which goes below. */
  .message {
    flex: 1 1 60%;
    min-width: 0;
    container-type: inline-size;
  }

  .turn {
    font-family: var(--font-heading);
    font-weight: 800;
    /* A long name makes the letters smaller, never a second line that moves the table. */
    font-size: min(var(--most, 32px), 190cqi / var(--length));
    line-height: 36px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .hint {
    font-size: 15px;
    line-height: 20px;
  }

  /* The last five seconds beat once a second. */
  .urgent {
    animation: hurry 1s ease-in-out infinite;
  }

  @keyframes hurry {
    15% {
      scale: 1.18;
    }
    30% {
      scale: 1;
    }
  }

  .timer circle {
    transition: stroke-dasharray 1s linear;
  }

  .timer {
    position: relative;
    flex: none;
    width: 56px;
    height: 56px;
  }

  /* On its own white circle, also at night. */
  .timer span {
    color: var(--ink);
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 18px;
  }

  .error {
    flex-basis: 100%;
    min-height: 20px;
    font-weight: 600;
    font-size: 14px;
    line-height: 20px;
  }

  /* A phone's browser toolbars leave less than the 844 px design height: the spacing tightens,
     and the board in the middle shrinks with the height left (fitHeight), so the hand and its
     buttons fit without scrolling. The hand keeps its size, so every card still shows 44 px. */
  @media (max-width: 899px) and (max-height: 800px), (max-height: 599px) {
    .status {
      padding-top: 10px;
    }

    .turn {
      --most: 28px;
      line-height: 32px;
    }

    .timer {
      width: 48px;
      height: 48px;
    }

    .timer svg {
      width: 100%;
      height: 100%;
    }
  }

  @media (max-width: 340px) {
    .hint {
      font-size: 14px;
    }
  }

  /* Laptop: the same table, wider. Status, hand and buttons share the bottom row. */
  @media (min-width: 900px) and (min-height: 600px) {
    .status {
      flex: 0 0 200px;
      align-self: center;
      padding: 0;
    }

    .message {
      flex-basis: 100%;
    }

    .turn {
      --most: 40px;
      line-height: 44px;
    }

    .hint {
      font-size: 16px;
      line-height: 23px;
    }
  }
</style>
