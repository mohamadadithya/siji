<script lang="ts">
  import Character from '../cards/Character.svelte';
  import { strings } from '../strings';
  import Icon from './Icon.svelte';

  let { onExit }: { onExit: () => void } = $props();
</script>

<main class="screen offline" aria-live="polite">
  <div class="message">
    <Character suit="plum" size={112} />
    <h1>{strings.offline.title}</h1>
    <p>{strings.offline.body}</p>
  </div>
  <button class="button" onclick={onExit}><Icon name="exit" /> {strings.disconnected.leave}</button>
</main>

<style>
  .offline {
    gap: 24px;
    padding: 24px 20px 28px;
  }

  .message {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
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
</style>
