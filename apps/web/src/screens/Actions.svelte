<script lang="ts">
  import { sameTeam, type PlayerView } from '@siji/engine';
  import type { GameClient } from '../lib/game-client.svelte';
  import { shoutSiji } from '../lib/sound.svelte';
  import { shortcutKey } from '../lib/table';
  import { strings } from '../strings';
  import Icon, { type IconName } from './Icon.svelte';

  // The buttons under the hand: the main one of the game (key D), and Siji! or Catch! (key S).
  let {
    view,
    client,
    main,
    keyboardHint,
  }: {
    view: PlayerView;
    client: GameClient;
    main: { icon: IconName; label: string; enabled: boolean; run: () => void };
    keyboardHint: string;
  } = $props();

  const calledBy = $derived(client.events.find((event) => event.type === 'called')?.seat);
  const catchable = $derived(
    view.catchable !== null && !sameTeam(view, view.catchable, view.seat) ? view.catchable : null,
  );
  const canCall = $derived(view.hand.length === 1);

  function rightAction() {
    if (catchable !== null) return client.signal('catch');
    if (!canCall) return;
    shoutSiji();
    client.signal('call');
  }

  function shortcut(event: KeyboardEvent) {
    const key = shortcutKey(event);
    // Holding the key down draws one card, not one per repeat.
    if (key === 'd' && main.enabled && !event.repeat) main.run();
    if (key === 's') rightAction();
  }
</script>

<svelte:window onkeydown={shortcut} />

<div class="actions">
  <button class="button draw" disabled={!main.enabled} aria-keyshortcuts="D" onclick={main.run}>
    <Icon name={main.icon} />
    {main.label}<span class="key">(D)</span>
  </button>
  {#if catchable !== null}
    <button
      class="button catch"
      aria-label={strings.table.catchPlayer(client.nameOf(catchable))}
      aria-keyshortcuts="S"
      onclick={rightAction}
    >
      <Icon name="catch" />
      {strings.table.catch}<span class="key">(S)</span>
    </button>
  {:else}
    <button
      class={['button', { pulse: calledBy === view.seat }]}
      disabled={!canCall}
      aria-keyshortcuts="S"
      onclick={rightAction}
    >
      <Icon name="call" />
      {strings.table.call}<span class="key">(S)</span>
    </button>
  {/if}
  <p class="keyboard-hint">{keyboardHint}</p>
</div>

<style>
  .pulse {
    animation: pop var(--hit) ease-out;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    padding: 0 20px;
  }

  .actions .button {
    flex: 1 1 0;
  }

  .draw {
    background-color: var(--kunyit);
    color: var(--ink);
  }

  .catch {
    background-color: var(--koral);
    color: var(--ink);
  }

  .key,
  .keyboard-hint {
    display: none;
  }

  /* Laptop: the same table, wider. Status, hand and buttons share the bottom row. */
  @media (min-width: 900px) and (min-height: 600px) {
    .actions {
      flex: 0 0 200px;
      flex-direction: column;
      padding: 0;
    }

    .actions .button {
      flex: none;
    }

    .key {
      display: inline;
    }

    .keyboard-hint {
      display: block;
      font-size: 15px;
      line-height: 20px;
    }
  }
</style>
