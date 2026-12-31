<script lang="ts">
  import { nameMaxLength } from '@siji/protocol';
  import { strings } from '../strings';
  import Icon from './Icon.svelte';

  // `full`: the room has no seat left, so watching is the only way in.
  let {
    code,
    name: initialName,
    full = false,
    adult = false,
    onJoin,
    onWatch,
    onBack,
  }: {
    code: string;
    name: string;
    full?: boolean;
    adult?: boolean; // both buttons confirm the player's age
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
      <h1 class="sign">{strings.joinRoom.title(code)}</h1>
    </div>
    {#if adult}
      <div class="adult" role="alert">
        <strong>{strings.adult.roomTitle}</strong>
        <p>{strings.adult.roomNote}</p>
      </div>
    {/if}
    {#if full}
      <p class="full" role="alert">{strings.errors.room_full}</p>
    {:else}
      <label>
        <span>{strings.joinRoom.name}</span>
        <input
          class="field"
          placeholder={strings.setup.player(2)}
          maxlength={nameMaxLength}
          autocomplete="off"
          bind:value={name}
        />
      </label>
    {/if}
    <div class="actions">
      {#if !full}
        <button type="submit" class="button-primary">
          <Icon name="door" />
          {adult ? strings.adult.join : strings.joinRoom.start}
        </button>
      {/if}
      <button type="button" class={full ? 'button-primary' : 'button'} onclick={onWatch}>
        <Icon name="eye" />
        {adult ? strings.adult.watch : strings.joinRoom.watch}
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

  label {
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 19px;
    line-height: 22px;
  }

  input {
    height: 52px;
    padding: 0 14px;
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 20px;
  }

  .adult {
    padding: 14px 18px;
    border: var(--edge);
    border-radius: 14px;
    background: var(--cloth);
    color: var(--ink);
    font-size: 16px;
    line-height: 22px;
  }

  .adult strong {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 22px;
    line-height: 28px;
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
