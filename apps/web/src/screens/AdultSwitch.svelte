<script lang="ts">
  import { strings } from '../strings';
  import Toggle from './Toggle.svelte';

  // Turns the version for adults on, after a question about age. Turning it off needs no answer.
  let { on = $bindable(), oneDevice }: { on: boolean; oneDevice: boolean } = $props();

  const text = strings.adult;
  let dialog: HTMLDialogElement;

  function toggle() {
    if (on) on = false;
    else dialog.showModal();
  }

  function confirm() {
    on = true;
    dialog.close();
  }
</script>

<button type="button" class="switch" role="switch" aria-checked={on} onclick={toggle}>
  <span class="description">
    <strong>{text.name}</strong>
    <span>{text.note}</span>
  </span>
  <Toggle {on} />
</button>

<dialog bind:this={dialog} aria-labelledby="adult-title">
  <h2 id="adult-title">{text.confirmTitle}</h2>
  <p>{oneDevice ? text.confirmAll : text.confirmHost}</p>
  <div class="answers">
    <button type="button" class="button" onclick={() => dialog.close()}>{text.cancel}</button>
    <button type="button" class="button yes" onclick={confirm}>{text.confirm}</button>
  </div>
</dialog>

<style>
  .switch {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 12px 14px;
    border: 5px solid var(--wood-dark);
    border-radius: 14px;
    background: var(--cloth);
    color: var(--ink);
    text-align: left;
  }

  .description {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    font-size: 14px;
    line-height: 19px;
  }

  strong {
    font-size: 16px;
    line-height: 22px;
  }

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

  .yes {
    background: var(--kunyit);
  }
</style>
