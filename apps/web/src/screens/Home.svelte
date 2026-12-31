<script lang="ts">
  import { roomCodeLength, roomCodePattern } from '@siji/protocol';
  import { prefersReducedMotion } from 'svelte/motion';
  import Character from '../cards/Character.svelte';
  import { motion } from '../lib/motion';
  import { music, setMusic } from '../lib/music.svelte';
  import { strings } from '../strings';
  import Banner from './Banner.svelte';
  import Icon from './Icon.svelte';

  let {
    onCreateRoom,
    onJoin,
    onPlayBots,
    onPlayOnOneDevice,
    onHowToPlay,
    onDownload,
    code: initialCode = '',
    error: initialError = null,
  }: {
    onCreateRoom: () => void;
    onJoin: (code: string) => void;
    onPlayBots: () => void;
    onPlayOnOneDevice: () => void;
    onHowToPlay: () => void;
    onDownload: () => void;
    code?: string;
    error?: string | null;
  } = $props();

  const letters = [...strings.title];
  // What is on the two shelves today.
  const shelves = [
    ['koral', 'kunyit', 'laut'],
    ['plum', 'back', 'kunyit'],
  ] as const;

  // A tapped snack hops and spins, just for fun.
  let spinning = $state<Record<string, boolean>>({});

  // svelte-ignore state_referenced_locally
  let code = $state(initialCode);
  // svelte-ignore state_referenced_locally
  let error = $state(initialError);
  let errorLine: HTMLElement;

  // On a short phone the reason for being sent here is below the fold. A new screen starts at its
  // top, so this waits until the screen has arrived.
  $effect(() => {
    if (!initialError) return;
    const behavior = prefersReducedMotion.current ? 'instant' : 'smooth';
    const arrived = setTimeout(
      () => errorLine.scrollIntoView({ block: 'nearest', behavior }),
      motion.screen,
    );
    return () => clearTimeout(arrived);
  });

  function join(event: SubmitEvent) {
    event.preventDefault();
    const normalized = code.toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (!roomCodePattern.test(normalized)) {
      error = strings.home.invalidCode;
      return;
    }
    onJoin(normalized);
  }

  // Like a muted video: until the browser allows sound, the button shows the music muted. The tap
  // that allows sound starts the music, so that tap does not also switch it off.
  const waiting = $derived(music.on && music.waiting);
  let unmuting = false;
  function toggleMusic() {
    if (unmuting) {
      unmuting = false;
      return;
    }
    setMusic(!music.on);
  }
</script>

<main class="screen home">
  <button
    class={['icon-button music', { waiting }]}
    role="switch"
    aria-checked={music.on}
    aria-label={waiting ? strings.home.musicWaiting : strings.home.music}
    onpointerdown={() => (unmuting = waiting)}
    onkeydown={() => (unmuting = waiting)}
    onclick={toggleMusic}
  >
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 18 V5 L19 3 V16" fill="none" stroke="currentColor" stroke-width="2.5" />
      <circle cx="6.5" cy="18" r="3" fill="currentColor" />
      <circle cx="16.5" cy="16" r="3" fill="currentColor" />
      <path
        class="slash"
        d="M3 3 L21 21"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linecap="round"
      />
    </svg>
  </button>
  <Banner>
    <h1 class="painted" aria-label={strings.title}>
      {#each letters as letter, index (index)}
        <span aria-hidden="true" style:--i={index}>{letter}</span>
      {/each}
    </h1>
    <p>{strings.tagline}</p>
  </Banner>
  <div class="case" aria-hidden="true">
    {#each shelves as shelf, row (row)}
      <div class="shelf">
        {#each shelf as snack, column (column)}
          <!-- svelte-ignore a11y_no_static_element_interactions (a decoration, hidden from assistive tech) -->
          <div
            class={['snack', { spin: spinning[`${row}-${column}`] }]}
            style:--i={row * 3 + column}
            onpointerdown={() => (spinning[`${row}-${column}`] = true)}
            onanimationend={(event) => {
              if (event.animationName.endsWith('spin')) spinning[`${row}-${column}`] = false;
            }}
          >
            <Character suit={snack} size={68} />
          </div>
        {/each}
      </div>
    {/each}
  </div>
  <div class="actions">
    <button class="button-primary create" onclick={onCreateRoom}>
      <Icon name="add" />
      {strings.home.createRoom}
    </button>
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
      <button type="submit"><Icon name="door" /> {strings.home.join}</button>
    </form>
    <p bind:this={errorLine} id="join-error" class="error" aria-live="assertive">{error ?? ''}</p>
    <div class="links">
      <button class="link" onclick={onPlayBots}>
        <Icon name="bot" />
        {strings.bots.title}
      </button>
      <button class="link" onclick={onPlayOnOneDevice}>
        <Icon name="phone" />
        {strings.playOnOneDevice}
      </button>
      <button class="link" onclick={onHowToPlay}>
        <Icon name="help" />
        {strings.home.howToPlay}
      </button>
      <button class="link" onclick={onDownload}>
        <Icon name="wifi" />
        {strings.home.download}
      </button>
    </div>
  </div>
  <footer class="credit">{strings.home.credit}</footer>
</main>

<style>
  .home {
    --screen-bg: var(--warung);
    --bounce: cubic-bezier(0.34, 1.56, 0.64, 1);
    gap: 18px;
    padding: 64px 24px 24px;
  }

  .music {
    position: absolute;
    top: 8px;
    right: 12px;
    z-index: 1;
  }

  /* Switched off, the slash draws itself across the note; switched on, it pulls back. */
  .slash {
    stroke-dasharray: 26;
    stroke-dashoffset: 26;
    transition: stroke-dashoffset 220ms ease-out;
  }

  [aria-checked='false'] .slash,
  .waiting .slash {
    stroke-dashoffset: 0;
  }

  .waiting svg {
    animation: nudge 1.6s ease-in-out infinite;
  }

  @keyframes nudge {
    50% {
      scale: 1.15;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .waiting svg {
      animation: none;
    }
  }

  /* The glass case with today's snacks. */
  .case {
    display: grid;
    flex: none;
    border: 12px solid var(--wood-dark);
    border-bottom-width: 18px;
    border-radius: 14px;
    background:
      linear-gradient(
        105deg,
        transparent 12%,
        color-mix(in srgb, var(--white) 55%, transparent) 13% 24%,
        transparent 25%
      ),
      var(--cloth);
  }

  .shelf {
    display: flex;
    justify-content: space-around;
    padding-top: 8px;
  }

  .shelf + .shelf {
    border-top: 8px solid var(--wood-dark);
  }

  /* Each snack stands on an enamel plate, and is set out one after another. */
  .snack {
    display: flex;
    padding-bottom: 4px;
    background: radial-gradient(50% 50%, var(--white) 78%, var(--laut) 80% 98%, transparent 100%)
      bottom / 100% 16px no-repeat;
    cursor: pointer;
    animation: set-out 500ms calc(500ms + var(--i) * 70ms) var(--bounce) both;
  }

  /* The snacks fidget on their plates, each on its own beat. */
  .snack > :global(svg) {
    display: block;
    transform-origin: 50% 90%;
    animation: fidget 1.9s calc(var(--i) * -0.7s) ease-in-out infinite alternate;
  }

  .snack.spin > :global(svg) {
    animation: hop-spin 700ms var(--bounce);
  }

  h1 {
    display: flex;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 104px;
    line-height: 92px;
    letter-spacing: 1px;
  }

  /* Each letter pops in, then the title gives a small wave every few seconds. */
  h1 span {
    display: inline-block;
    animation:
      pop-in 500ms calc(300ms + var(--i) * 80ms) var(--bounce) both,
      wave 6s calc(1.4s + var(--i) * 90ms) ease-in-out infinite;
  }

  .actions > * {
    animation: rise 500ms calc(700ms + var(--n, 0) * 70ms) ease-out both;
  }

  .actions > :nth-child(2) {
    --n: 1;
  }

  .actions > :nth-child(3) {
    --n: 2;
  }

  .actions > :nth-child(4) {
    --n: 3;
  }

  .credit {
    animation: rise 500ms 1s ease-out both;
    font-weight: 600;
    font-size: 14px;
    line-height: 20px;
    text-align: center;
  }

  /* A shine sweeps across the main button now and then. */
  .create {
    position: relative;
    overflow: hidden;
  }

  .create::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(
      110deg,
      transparent 35%,
      color-mix(in srgb, var(--white) 35%, transparent) 50%,
      transparent 65%
    );
    translate: -100% 0;
    animation: shine 5s 2s ease-in-out infinite;
  }

  .music {
    animation: rise 500ms 900ms ease-out both;
  }

  @keyframes set-out {
    from {
      translate: 0 -40px;
      opacity: 0;
    }
  }

  @keyframes fidget {
    from {
      rotate: -4deg;
    }
    to {
      rotate: 4deg;
      translate: 0 -2px;
    }
  }

  @keyframes hop-spin {
    40% {
      translate: 0 -36px;
      scale: 1.08;
    }
    100% {
      rotate: 360deg;
    }
  }

  @keyframes pop-in {
    from {
      scale: 0;
      opacity: 0;
    }
  }

  @keyframes wave {
    0%,
    12%,
    100% {
      translate: 0 0;
    }
    6% {
      translate: 0 -14px;
    }
  }

  @keyframes rise {
    from {
      translate: 0 20px;
      opacity: 0;
    }
  }

  @keyframes shine {
    0%,
    60% {
      translate: -100% 0;
    }
    100% {
      translate: 100% 0;
    }
  }

  p {
    max-width: 300px;
    font-weight: 600;
    font-size: 16px;
    line-height: 22px;
  }

  .actions {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: var(--push);
  }

  .join {
    display: flex;
    align-items: center;
    height: 64px;
    padding: 5px 5px 5px 18px;
    border: 3px solid var(--ink);
    border-radius: var(--button-radius-primary);
    box-shadow: 0 4px 0 var(--ink);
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
    display: flex;
    flex: none;
    align-items: center;
    gap: 8px;
    height: 100%;
    padding: 0 16px;
    border: 0;
    border-radius: 9px;
    background: var(--laut);
    color: var(--white);
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 20px;
  }

  .error {
    min-height: 20px;
    scroll-margin-bottom: 24px;
    margin-top: -6px;
    font-weight: 600;
    font-size: 15px;
    line-height: 20px;
  }

  .links .link {
    flex-direction: column;
    gap: 2px;
    padding-inline: 2px;
    font-size: 14px;
    white-space: nowrap;
  }

  .links {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }

  /* Wide: the sign and the snacks on the left, the ways to play on the right. */
  @media (min-width: 900px) {
    .home {
      --screen-width: 1040px;
      display: grid;
      grid-template-columns: minmax(0, 1fr) 400px;
      align-content: center;
      gap: 24px 72px;
      overflow: visible;
      padding: 40px 48px;
    }

    .credit {
      grid-column: 1 / -1;
      margin-top: 24px;
    }

    .actions {
      grid-column: 2;
      grid-row: 1 / span 2;
      align-self: center;
      margin-top: 0;
    }
  }
</style>
