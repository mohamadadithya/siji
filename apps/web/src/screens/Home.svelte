<script lang="ts">
  import { roomCodeLength, roomCodePattern } from '@siji/protocol';
  import Card from '../cards/Card.svelte';
  import { music, setMusic } from '../lib/music.svelte';
  import { strings } from '../strings';

  let {
    onCreateRoom,
    onJoin,
    onPlayOnOneDevice,
    onHowToPlay,
    code: initialCode = '',
    error: initialError = null,
  }: {
    onCreateRoom: () => void;
    onJoin: (code: string) => void;
    onPlayOnOneDevice: () => void;
    onHowToPlay: () => void;
    code?: string;
    error?: string | null;
  } = $props();

  // svelte-ignore state_referenced_locally
  let code = $state(initialCode);
  // svelte-ignore state_referenced_locally
  let error = $state(initialError);

  function join(event: SubmitEvent) {
    event.preventDefault();
    const normalized = code.toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (!roomCodePattern.test(normalized)) {
      error = strings.home.invalidCode;
      return;
    }
    onJoin(normalized);
  }
</script>

<main class="screen home">
  <button
    class="icon-button music"
    role="switch"
    aria-checked={music.on}
    aria-label={strings.home.music}
    onclick={() => setMusic(!music.on)}
  >
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 18 V5 L19 3 V16" fill="none" stroke="currentColor" stroke-width="2.5" />
      <circle cx="6.5" cy="18" r="3" fill="currentColor" />
      <circle cx="16.5" cy="16" r="3" fill="currentColor" />
      {#if !music.on}
        <path d="M3 3 L21 21" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />
      {/if}
    </svg>
  </button>
  <div class="decoration" aria-hidden="true">
    <div style:left="-28px" style:top="40px" style:rotate="-14deg">
      <Card suit="laut" face="reverse" width={150} />
    </div>
    <div style:left="118px" style:top="22px" style:rotate="4deg">
      <Card suit="koral" face="1" width={150} />
    </div>
    <div style:left="262px" style:top="62px" style:rotate="17deg">
      <Card suit="plum" face="draw2" width={150} />
    </div>
  </div>
  <div class="heading">
    <h1>{strings.title}</h1>
    <p>{strings.tagline}</p>
  </div>
  <div class="actions">
    <button class="button-primary" onclick={onCreateRoom}>{strings.home.createRoom}</button>
    <form class="join" onsubmit={join}>
      <input
        aria-label={strings.home.roomCode}
        placeholder={strings.home.roomCode}
        maxlength={roomCodeLength + 2}
        autocapitalize="characters"
        autocomplete="off"
        spellcheck="false"
        aria-invalid={error !== null}
        aria-describedby="join-error"
        bind:value={code}
        oninput={() => (error = null)}
      />
      <button type="submit">{strings.home.join}</button>
    </form>
    <p id="join-error" class="error" aria-live="assertive">{error ?? ''}</p>
    <div class="links">
      <button class="link" onclick={onPlayOnOneDevice}>{strings.playOnOneDevice}</button>
      <button class="link" onclick={onHowToPlay}>{strings.home.howToPlay}</button>
    </div>
  </div>
</main>

<style>
  .home {
    --screen-bg: var(--kunyit);
    padding: 0 24px 32px;
  }

  .music {
    position: absolute;
    top: 16px;
    right: 16px;
    z-index: 1;
  }

  .decoration {
    position: relative;
    flex: none;
    height: 300px;
    margin: 0 -24px;
  }

  .decoration div {
    position: absolute;
  }

  .heading {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: 26px;
  }

  h1 {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 128px;
    line-height: 112px;
    letter-spacing: -3px;
  }

  p {
    max-width: 300px;
    font-size: 18px;
    line-height: 26px;
  }

  .actions {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: var(--push);
    padding-top: 24px;
  }

  .join {
    display: flex;
    align-items: center;
    height: 64px;
    padding: 6px 6px 6px 20px;
    border: 2px solid var(--ink);
    border-radius: 32px;
    background: var(--white);
  }

  .join input {
    flex: 1 1 auto;
    min-width: 0;
    height: 100%;
    border: 0;
    background: transparent;
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 20px;
    letter-spacing: 1px;
    text-transform: uppercase;
  }

  .join input:focus-visible {
    outline: none;
    box-shadow: none;
  }

  .join:focus-within {
    outline: 3px solid var(--ink);
    outline-offset: 2px;
  }

  .join input::placeholder {
    letter-spacing: 0;
    text-transform: none;
  }

  .join button {
    flex: none;
    height: 100%;
    padding: 0 24px;
    border: 0;
    border-radius: 26px;
    background: var(--table);
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 20px;
  }

  .error {
    min-height: 20px;
    margin-top: -6px;
    font-weight: 600;
    font-size: 15px;
    line-height: 20px;
  }

  .links {
    display: flex;
    justify-content: space-between;
  }

  /* Beyond phone width the decoration cards show whole instead of running off the edge. */
  @media (min-width: 600px) {
    .home {
      overflow: visible;
    }
  }

  /* Wide: the cards and title on the left, the ways to play on the right. */
  @media (min-width: 900px) {
    .home {
      --screen-width: 1040px;
      display: grid;
      grid-template-columns: minmax(0, 1fr) 400px;
      align-content: center;
      column-gap: 72px;
      padding: 40px 48px;
    }

    .decoration {
      grid-column: 1;
      width: 420px;
      margin: 0;
    }

    .heading {
      grid-column: 1;
    }

    .actions {
      grid-column: 2;
      grid-row: 1 / span 2;
      align-self: center;
      margin-top: 0;
      padding-top: 0;
    }
  }
</style>
