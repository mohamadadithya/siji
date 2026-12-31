<script lang="ts">
  import type { GameClient } from '../lib/game-client.svelte';
  import { bubbleIn, bubbleOut, popIn } from '../lib/motion';
  import { strings } from '../strings';
  import Avatar from './Avatar.svelte';

  // Opens the chat. Shows how many messages are new, and the newest one for a moment.
  let { client }: { client: GameClient } = $props();
</script>

<div class="chat">
  <button
    class={['icon-button', { nudged: client.incoming }]}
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
      {#key client.unread}
        <span class="badge" aria-hidden="true" in:popIn>
          {client.unread > 9 ? '9+' : client.unread}
        </span>
      {/key}
    {/if}
  </button>
  <div class="live" aria-live="polite">
    {#if client.incoming}
      {#key client.incoming.id}
        <div class="toast" in:bubbleIn={{ from: 'top right' }} out:bubbleOut>
          <Avatar name={client.incoming.name} seat={client.incoming.seat} size={28} />
          <p>
            <strong>{client.incoming.name}</strong>
            {client.incoming.text}
          </p>
        </div>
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
    background: var(--terpal);
    color: var(--white);
    font-weight: 700;
    font-size: 14px;
    line-height: 22px;
  }

  /* A new message rattles the button. */
  .nudged {
    animation: rattle 600ms ease-in-out;
  }

  @keyframes rattle {
    20% {
      rotate: -14deg;
    }
    45% {
      rotate: 11deg;
    }
    70% {
      rotate: -6deg;
    }
  }

  /* Under the button, over whatever is there, and never in the way of a tap. One line, so it
     hides little of the table; the chat has the whole message. */
  .live {
    position: absolute;
    display: grid;
    justify-items: end;
    top: calc(100% + 14px);
    right: var(--toast-right, 0px);
    pointer-events: none;
  }

  .toast {
    position: relative;
    display: flex;
    grid-area: 1 / 1;
    align-items: center;
    gap: 8px;
    width: max-content;
    max-width: min(260px, 68vw);
    padding: 5px 14px 5px 6px;
    border: var(--edge);
    border-radius: 18px;
    background: var(--cloth);
    color: var(--ink);
    box-shadow: var(--lift);
    font-size: 15px;
    line-height: 20px;
  }

  /* The tail points up at the button, wherever the bubble is moved to. */
  .toast::before {
    content: '';
    position: absolute;
    top: -9px;
    right: calc(14px - var(--toast-right, 0px));
    width: 13px;
    height: 13px;
    border: solid var(--ink);
    border-width: 3px 0 0 3px;
    background: var(--cloth);
    rotate: 45deg;
  }

  .toast p {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
