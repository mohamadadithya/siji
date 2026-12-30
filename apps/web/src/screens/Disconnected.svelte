<script lang="ts">
  import type { Snippet } from 'svelte';
  import Character from '../cards/Character.svelte';
  import { secondsLeft } from '../lib/countdown.svelte';
  import { fitHeight } from '../lib/fit';
  import { canShareRoom, shareRoom } from '../lib/room-link';
  import { strings } from '../strings';
  import Icon from './Icon.svelte';

  // `goOn`: enough players are left to play on without whoever is away.
  let {
    name,
    goOn = false,
    code,
    deadline,
    chat,
    onEnd,
    onExit,
  }: {
    name: string;
    goOn?: boolean;
    code: string;
    deadline: number | undefined;
    chat?: Snippet;
    onEnd: () => void;
    onExit: () => void;
  } = $props();

  const timer = secondsLeft(() => deadline);
  const waitedOut = $derived(timer.value === 0);
  const minutes = $derived(Math.floor((timer.value ?? 0) / 60));
  const seconds = $derived((timer.value ?? 0) % 60);
  const note = $derived.by(() => {
    const text = strings.disconnected;
    if (goOn) return waitedOut ? text.endNoteGoOn : text.waitNoteGoOn;
    return waitedOut ? text.endNote : text.waitNote;
  });
</script>

<main class="screen fit disconnected">
  <div class="corner">{@render chat?.()}</div>
  <div class="characters fit-region" aria-hidden="true" {@attach fitHeight(128)}>
    <Character suit="koral" size={128} />
    <Character suit="laut" size={104} />
  </div>
  <div class="message">
    <h1>{strings.disconnected.title(name)}</h1>
    <p>{strings.disconnected.body}</p>
    <div class="countdown" role="timer">{strings.disconnected.countdown(minutes, seconds)}</div>
    <p>{note}</p>
  </div>
  <div class="actions">
    {#if waitedOut}
      <button class="button-primary" onclick={onEnd}>
        <Icon name={goOn ? 'next' : 'check'} />
        {goOn ? strings.disconnected.goOn : strings.disconnected.endMatch}
      </button>
    {:else if canShareRoom()}
      <button class="button-primary" onclick={() => shareRoom(code)}>
        <Icon name="share" />
        {strings.disconnected.resendLink}
      </button>
    {/if}
    <button class="button" onclick={onExit}>
      <Icon name="exit" />
      {strings.disconnected.leave}
    </button>
  </div>
</main>

<style>
  .disconnected {
    gap: 24px;
    padding: 24px 20px 28px;
  }

  .corner {
    position: absolute;
    top: 24px;
    right: 20px;
    z-index: 1;
  }

  .characters {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    gap: 16px;
    min-height: 80px;
  }

  .characters > :global(svg) {
    zoom: var(--fit, 1);
  }

  .message {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    text-align: center;
    font-size: 16px;
    line-height: 22px;
  }

  h1 {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 36px;
    line-height: 40px;
  }

  .message p {
    max-width: 320px;
  }

  .countdown {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 72px;
    line-height: 72px;
    font-variant-numeric: tabular-nums;
  }

  .actions {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: var(--push);
  }
</style>
