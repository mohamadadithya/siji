<script lang="ts">
  import { chatMaxLength, type ChatMessage } from '@siji/protocol';
  import { isEmoji } from '../lib/emoji';
  import type { GameClient } from '../lib/game-client.svelte';
  import { bubbleIn } from '../lib/motion';
  import { strings } from '../strings';
  import Avatar from './Avatar.svelte';
  import Icon from './Icon.svelte';
  import ScrollFade from './ScrollFade.svelte';

  // The chat of an online room, over any of its screens. In a match with teams the server sends
  // a message to the team only.
  let { client }: { client: GameClient } = $props();

  const text = strings.chat;
  let dialog: HTMLDialogElement;
  let list = $state<HTMLElement>();
  let draft = $state('');
  const mine = $derived(client.view?.seat);

  $effect(() => {
    if (client.chatOpen) dialog.showModal();
    else dialog.close();
  });

  // The newest message is at the bottom, and stays in sight.
  $effect(() => {
    if (client.chatOpen && client.chat.length > 0)
      list?.lastElementChild?.scrollIntoView({ block: 'end' });
  });

  const canSend = $derived(client.online && draft.trim() !== '');

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (!canSend) return;
    client.say(draft.trim());
    draft = '';
  }
</script>

{#snippet row(message: ChatMessage, own: boolean)}
  <li class={{ mine: own, emoji: isEmoji(message.text) }}>
    {#if !own}<Avatar name={message.name} seat={message.seat} size={30} />{/if}
    <div class="bubble" in:bubbleIn={{ from: own ? 'bottom right' : 'bottom left' }}>
      <span class="who">{message.name}{message.team ? ` · ${text.team}` : ''}</span>
      <span class="text">{message.text}</span>
    </div>
  </li>
{/snippet}

<dialog bind:this={dialog} aria-label={text.title} onclose={() => client.closeChat()}>
  <div class="panel">
    <header>
      <div>
        <h2>{text.title}</h2>
        <p>{client.view?.teams ? text.teamOnly : text.everyone}</p>
      </div>
      <button class="icon-button" aria-label={text.close} onclick={() => client.closeChat()}>
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <path
            d="M4 4 L16 16 M16 4 L4 16"
            stroke="currentColor"
            stroke-width="3.5"
            stroke-linecap="round"
          />
        </svg>
      </button>
    </header>

    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="messages" role="log" aria-label={text.messages} tabindex="0">
      {#if client.chat.length === 0}
        <p class="empty">{text.empty}</p>
      {/if}
      <!-- Always there, so that the first message springs in like the rest. -->
      <ul bind:this={list}>
        {#each client.chat as message (message.id)}
          {@render row(message, message.seat === mine)}
        {/each}
      </ul>
    </div>

    <ScrollFade>
      <div class="quick" role="group" aria-label={text.quickLabel}>
        {#each text.quick as phrase (phrase)}
          <button onclick={() => client.say(phrase)}>{phrase}</button>
        {/each}
      </div>
    </ScrollFade>

    {#if client.error === 'chat_too_fast'}
      <p class="error" role="alert">{strings.errors.chat_too_fast}</p>
    {/if}
    <form onsubmit={submit}>
      <input
        class="field"
        aria-label={text.input}
        placeholder={text.input}
        maxlength={chatMaxLength}
        autocomplete="off"
        enterkeyhint="send"
        bind:value={draft}
      />
      <button class="send" disabled={!canSend}><Icon name="send" /> {text.send}</button>
    </form>
  </div>
</dialog>

<style>
  /* At the top, so a phone's keyboard opens below it. */
  dialog {
    width: min(100vw - 24px, 440px);
    max-width: none;
    height: min(520px, 100dvh - 24px, max(62dvh, 400px));
    margin: 12px auto auto;
    padding: 0;
    border: 5px solid var(--wood-dark);
    border-radius: 20px;
    background: var(--table);
    color: var(--ink);
  }

  dialog::backdrop {
    background: color-mix(in srgb, var(--ink) 55%, transparent);
  }

  .panel {
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 100%;
    padding: 16px;
  }

  header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    font-size: 14px;
    line-height: 18px;
  }

  h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 26px;
    line-height: 28px;
  }

  .messages {
    flex: 1 1 0;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .empty {
    padding-top: 24px;
    text-align: center;
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    align-items: flex-end;
    align-self: flex-start;
    gap: 10px;
    max-width: 88%;
  }

  li.mine {
    align-self: flex-end;
  }

  /* A speech bubble whose tail points at whoever said it. */
  .bubble {
    position: relative;
    display: flex;
    flex-direction: column;
    min-width: 0;
    margin-bottom: 4px;
    padding: 6px 14px 8px;
    border: 2px solid var(--ink);
    border-radius: 16px 16px 16px 4px;
    background: var(--cloth);
    color: var(--ink);
  }

  .mine .bubble {
    margin-right: 8px;
    border-radius: 16px 16px 4px 16px;
    background: var(--kunyit);
    color: var(--ink);
  }

  .bubble::after {
    content: '';
    position: absolute;
    bottom: 5px;
    left: -7px;
    width: 10px;
    height: 10px;
    border: solid var(--ink);
    border-width: 0 0 2px 2px;
    background: inherit;
    rotate: 45deg;
  }

  .mine .bubble::after {
    right: -7px;
    left: auto;
    border-width: 2px 2px 0 0;
  }

  /* Emoji alone need no bubble: they are large, and dance once. */
  .emoji .bubble {
    padding: 0 4px;
    border-color: transparent;
    background: none;
  }

  .emoji .bubble::after {
    display: none;
  }

  .emoji .text {
    font-size: 40px;
    line-height: 48px;
    animation: dance 900ms 200ms ease-in-out;
  }

  @keyframes dance {
    20% {
      rotate: -14deg;
      scale: 1.2;
    }
    45% {
      rotate: 12deg;
      scale: 1.1;
    }
    70% {
      rotate: -8deg;
    }
  }

  .who {
    font-weight: 700;
    font-size: 14px;
    line-height: 18px;
  }

  .text {
    font-size: 16px;
    line-height: 21px;
    overflow-wrap: anywhere;
  }

  .quick {
    display: flex;
    gap: 6px;
    width: max-content;
  }

  .quick button {
    min-width: 44px;
    height: 44px;
    padding: 0 14px;
    border: 2px solid var(--ink);
    border-radius: 10px;
    background: var(--cloth);
    font-weight: 600;
    font-size: 15px;
    white-space: nowrap;
  }

  .error {
    font-weight: 600;
    font-size: 14px;
    line-height: 18px;
  }

  form {
    display: flex;
    gap: 8px;
  }

  input {
    flex: 1 1 0;
    min-width: 0;
    height: 48px;
    padding: 0 14px;
    font-size: 16px;
  }

  .send {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 48px;
    padding: 0 12px;
    border: var(--edge);
    border-radius: 12px;
    background: var(--kunyit);
    color: var(--ink);
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 17px;
  }

  .send:disabled {
    opacity: 0.45;
  }
</style>
