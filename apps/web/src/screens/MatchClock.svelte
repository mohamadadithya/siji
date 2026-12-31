<script lang="ts">
  import { secondsLeft } from '../lib/countdown.svelte';
  import { strings } from '../strings';

  // What is left of the match time. Once it is up, the match ends with the turn in progress.
  let { ends, timeUp }: { ends: number | undefined; timeUp: boolean } = $props();

  const left = secondsLeft(() => ends);
  const time = $derived(
    left.value === null
      ? null
      : strings.disconnected.countdown(Math.floor(left.value / 60), left.value % 60),
  );
</script>

{#if timeUp}
  <span class="clock last">{strings.table.timeUp}</span>
{:else if time !== null && left.value !== null}
  <span
    class={['clock', { last: left.value <= 30 }]}
    role="timer"
    aria-label={strings.table.matchTimeLeft(time)}
  >
    {time}
  </span>
{/if}

<style>
  .clock {
    padding: 1px 10px;
    border: 2px solid var(--ink);
    border-radius: 6px;
    background: var(--white);
    color: var(--ink);
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 17px;
    font-variant-numeric: tabular-nums;
    line-height: 22px;
  }

  .last {
    background: var(--kunyit);
    color: var(--ink);
  }
</style>
