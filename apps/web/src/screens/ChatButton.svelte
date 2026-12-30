<script lang="ts">
  import { fade } from 'svelte/transition';
  import type { GameClient } from '../lib/game-client.svelte';
  import { popIn } from '../lib/motion';
  import { strings } from '../strings';

  // Opens the chat. Shows how many messages are new, and the newest one for a moment.
  let { client }: { client: GameClient } = $props();
</script>

<div class="chat">
  <button
    class="icon-button"
    aria-label={client.unread > 0 ? strings.chat.openNew(client.unread) : strings.chat.open}
    onclick={() => client.openChat()}
  >
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M4 4 H20 V16 H11 L6 20.5 V16 H4 Z"
        fill="none"
        stroke="currentColor"
        stroke-width="3"
        stroke-linejoin="round"
      />
    </svg>
    {#if client.unread > 0}
      <span class="badge" aria-hidden="true">{client.unread > 9 ? '9+' : client.unread}</span>
    {/if}
  </button>
  <div class="live" aria-live="polite">
    {#if client.incoming}
      {#key client.incoming.id}
        <p class="toast" in:popIn out:fade={{ duration: 150 }}>
          <strong>{client.incoming.name}</strong>
          {client.incoming.text}
        </p>
      {/key}
    {/if}
  </div>
</div>

<style>
  .chat {
    position: relative;
    z-index: 3;
    flex: none;
  }

  .icon-button {
    position: relative;
  }

  .badge {
    position: absolute;
    top: -5px;
    right: -5px;
    min-width: 22px;
    padding: 0 5px;
    border-radius: 11px;
    background: var(--ink);
    color: var(--white);
    font-weight: 700;
    font-size: 14px;
    line-height: 22px;
  }

  /* Under the button, over whatever is there, and never in the way of a tap. One line, so it
     hides little of the table; the chat has the whole message. */
  .live {
    position: absolute;
    top: calc(100% + 8px);
    right: var(--toast-right, 0);
    pointer-events: none;
  }

  .toast {
    width: max-content;
    max-width: min(240px, 64vw);
    padding: 8px 14px;
    overflow: hidden;
    border-radius: 16px;
    background: var(--ink);
    color: var(--white);
    font-size: 15px;
    line-height: 20px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
