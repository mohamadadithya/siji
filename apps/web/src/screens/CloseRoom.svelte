<script lang="ts">
  import { strings } from '../strings';
  import Icon from './Icon.svelte';

  // The host's button that closes the room for everyone. It cannot be undone, so it asks first.
  let { onClose }: { onClose: () => void } = $props();

  const text = strings.closeRoom;
  let dialog: HTMLDialogElement;
</script>

<button class="link" onclick={() => dialog.showModal()}>
  <Icon name="power" />
  {text.button}
</button>

<dialog bind:this={dialog} aria-labelledby="close-room-title">
  <h2 id="close-room-title">{text.title}</h2>
  <p>{text.body}</p>
  <div class="answers">
    <button class="button" onclick={() => dialog.close()}>{text.cancel}</button>
    <button class="button confirm" onclick={onClose}><Icon name="power" /> {text.confirm}</button>
  </div>
</dialog>

<style>
  dialog {
    width: min(350px, calc(100% - 40px));
    padding: 20px;
    border: 5px solid var(--wood-dark);
    border-radius: 20px;
    background: var(--cloth);
    color: var(--ink);
    text-align: center;
  }

  h2 {
    margin: 0 0 8px;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 26px;
    line-height: 30px;
  }

  p {
    font-size: 16px;
    line-height: 23px;
  }

  .answers {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(118px, 1fr));
    gap: 10px;
    margin-top: 18px;
  }

  .confirm {
    background: var(--terpal);
    color: var(--white);
  }
</style>
