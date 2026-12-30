<script lang="ts">
  import Card from '../cards/Card.svelte';
  import { playSplash } from '../lib/music.svelte';
  import { strings } from '../strings';

  let { onDone }: { onDone: () => void } = $props();

  let started = $state(false);

  // The jingle needs the tap itself, since browsers only start audio in answer to one.
  async function start() {
    if (started) return;
    started = true;
    await playSplash();
    onDone();
  }
</script>

<main class="screen splash">
  <div class="logo">
    <div class="card" aria-hidden="true">
      <Card suit="koral" face="1" width={160} />
    </div>
    <h1>{strings.title}</h1>
  </div>
  <!-- svelte-ignore a11y_autofocus -->
  <button class="button-primary" autofocus disabled={started} onclick={start}>
    {strings.splash.start}
  </button>
</main>

<style>
  .splash {
    --screen-bg: var(--kunyit);
    align-items: center;
    padding: 0 24px 48px;
  }

  .logo {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    margin: auto 0;
  }

  .card {
    rotate: -6deg;
  }

  h1 {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 128px;
    line-height: 112px;
    letter-spacing: -3px;
  }

  button {
    align-self: stretch;
  }

  /* The jingle plays out before the home screen; the button stays in place, dimmed. */
  button:disabled {
    opacity: 0.6;
  }

  @media (min-width: 900px) {
    .splash {
      min-height: 100dvh;
    }

    button {
      align-self: center;
      width: 400px;
    }
  }
</style>
