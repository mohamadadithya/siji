<script lang="ts">
  import { nameMaxLength } from '@siji/protocol';
  import { strings } from '../strings';

  // `full`: the room has no seat left, so watching is the only way in.
  let {
    code,
    name: initialName,
    full = false,
    onJoin,
    onWatch,
    onBack,
  }: {
    code: string;
    name: string;
    full?: boolean;
    onJoin: (name: string) => void;
    onWatch: () => void;
    onBack: () => void;
  } = $props();

  // svelte-ignore state_referenced_locally
  let name = $state(initialName);

  function submit(event: SubmitEvent) {
    event.preventDefault();
    onJoin(name.trim() || strings.setup.player(2));
  }
</script>

<main class="screen">
  <form onsubmit={submit}>
    <div class="header">
      <button type="button" class="icon-button" aria-label={strings.back} onclick={onBack}>
        <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
          <path
            d="M14 4 L7 11 L14 18"
            fill="none"
            stroke="currentColor"
            stroke-width="3.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>
      <h1>{strings.joinRoom.title(code)}</h1>
    </div>
    {#if full}
      <p class="full" role="alert">{strings.errors.room_full}</p>
    {:else}
      <label>
        <span>{strings.joinRoom.name}</span>
        <input
          placeholder={strings.setup.player(2)}
          maxlength={nameMaxLength}
          autocomplete="off"
          bind:value={name}
        />
      </label>
    {/if}
    <div class="actions">
      {#if !full}
        <button type="submit" class="button-primary">{strings.joinRoom.start}</button>
      {/if}
      <button
        type="button"
        class={full ? 'button-primary' : 'button button-outline'}
        onclick={onWatch}
      >
        {strings.joinRoom.watch}
      </button>
      <p class="note">{strings.joinRoom.watchNote}</p>
    </div>
  </form>
</main>

<style>
  form {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 18px;
    padding: 24px 20px;
  }

  .header {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  h1 {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 32px;
    line-height: 36px;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-weight: 600;
    font-size: 15px;
    line-height: 20px;
  }

  input {
    height: 52px;
    border: 2px solid var(--ink-muted);
    border-radius: 16px;
    background: var(--white);
    padding: 0 14px;
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 20px;
  }

  .full {
    font-weight: 600;
    font-size: 17px;
    line-height: 24px;
  }

  .actions {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-top: var(--push);
  }

  .note {
    font-size: 14px;
    line-height: 20px;
    text-align: center;
  }
</style>
