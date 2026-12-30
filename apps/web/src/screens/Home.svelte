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
    onDownload,
    code: initialCode = '',
    error: initialError = null,
  }: {
    onCreateRoom: () => void;
    onJoin: (code: string) => void;
    onPlayOnOneDevice: () => void;
    onHowToPlay: () => void;
    onDownload: () => void;
    code?: string;
    error?: string | null;
  } = $props();

  const decorationCards = [
    { suit: 'laut', face: 'reverse', left: -28, top: 40, turn: -14 },
    { suit: 'koral', face: '1', left: 118, top: 22, turn: 4 },
    { suit: 'plum', face: 'draw2', left: 262, top: 62, turn: 17 },
  ] as const;
  const letters = [...strings.title];
  // Small suit shapes drifting up behind everything, placed by hand so the page stays the same.
  const shapeColors = ['--koral', '--laut', '--plum', '--white'];
  const shapes = Array.from({ length: 12 }, (_, index) => ({
    kind: ['circle', 'square', 'triangle'][index % 3],
    left: (index * 37) % 100,
    size: 14 + ((index * 7) % 16),
    duration: 14 + ((index * 5) % 10),
    delay: -((index * 3.7) % 20),
    color: `var(${shapeColors[index % shapeColors.length]})`,
  }));

  // A tapped decoration card hops and spins, just for fun.
  let spinning = $state([false, false, false]);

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
  <div class="shapes" aria-hidden="true">
    {#each shapes as shape, index (index)}
      <span
        class={shape.kind}
        style:left="{shape.left}%"
        style:width="{shape.size}px"
        style:height="{shape.size}px"
        style:background={shape.color}
        style:animation-duration="{shape.duration}s"
        style:animation-delay="{shape.delay}s"
      ></span>
    {/each}
  </div>
  <div class="decoration" aria-hidden="true">
    <div class="rays"></div>
    {#each decorationCards as card, index (index)}
      <div
        class="deal"
        style:left="{card.left}px"
        style:top="{card.top}px"
        style:rotate="{card.turn}deg"
        style:--i={index}
      >
        <!-- svelte-ignore a11y_no_static_element_interactions (a decoration, hidden from assistive tech) -->
        <div
          class={['float', { spin: spinning[index] }]}
          onpointerdown={() => (spinning[index] = true)}
          onanimationend={(event) => {
            if (event.animationName.endsWith('spin')) spinning[index] = false;
          }}
        >
          <Card suit={card.suit} face={card.face} width={150} />
        </div>
      </div>
    {/each}
  </div>
  <div class="heading">
    <h1 aria-label={strings.title}>
      {#each letters as letter, index (index)}
        <span aria-hidden="true" style:--i={index}>{letter}</span>
      {/each}
    </h1>
    <p>{strings.tagline}</p>
  </div>
  <div class="actions">
    <button class="button-primary create" onclick={onCreateRoom}>{strings.home.createRoom}</button>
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
      <button class="link" onclick={onDownload}>{strings.home.download}</button>
    </div>
  </div>
  <footer class="credit">{strings.home.credit}</footer>
</main>

<style>
  /* Its own stacking context, so the drifting shapes sit above the background but below the rest. */
  .home {
    --screen-bg: var(--kunyit);
    --bounce: cubic-bezier(0.34, 1.56, 0.64, 1);
    isolation: isolate;
    padding: 0 24px 32px;
  }

  .shapes {
    position: absolute;
    inset: 0;
    z-index: -1;
    overflow: hidden;
    pointer-events: none;
  }

  .shapes span {
    position: absolute;
    top: 100%;
    opacity: 0.45;
    animation: drift linear infinite;
  }

  .circle {
    border-radius: 50%;
  }

  .square {
    border-radius: 22%;
  }

  .triangle {
    clip-path: polygon(50% 6%, 96% 92%, 4% 92%);
  }

  .music {
    position: absolute;
    top: 16px;
    right: 16px;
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

  .decoration {
    position: relative;
    flex: none;
    height: 300px;
    margin: 0 -24px;
  }

  /* Slow sun rays behind the cards, fading out toward the edges; below the text, like the shapes. */
  .rays {
    --size: 760px;
    position: absolute;
    top: 150px;
    left: 50%;
    z-index: -1;
    width: var(--size);
    height: var(--size);
    margin: calc(var(--size) / -2) 0 0 calc(var(--size) / -2);
    background: repeating-conic-gradient(var(--kunyit-light) 0deg 9deg, transparent 9deg 24deg);
    mask: radial-gradient(circle, black 15%, transparent 62%);
    animation:
      fade-in 900ms ease-out both,
      spin 40s linear infinite;
  }

  /* The cards are dealt in one after another, then float, each on its own beat. */
  .deal {
    position: absolute;
    animation: deal 650ms calc(var(--i) * 110ms) var(--bounce) both;
  }

  .float {
    cursor: pointer;
    animation: float 3.6s calc(800ms + var(--i) * -1.1s) ease-in-out infinite;
  }

  .float.spin {
    animation: hop-spin 700ms var(--bounce);
  }

  .heading {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: 26px;
  }

  h1 {
    display: flex;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 128px;
    line-height: 112px;
    letter-spacing: -3px;
  }

  /* Each letter pops in, then the title gives a small wave every few seconds. */
  h1 span {
    display: inline-block;
    animation:
      pop-in 500ms calc(300ms + var(--i) * 80ms) var(--bounce) both,
      wave 6s calc(1.4s + var(--i) * 90ms) ease-in-out infinite;
  }

  .heading p {
    animation: rise 500ms 600ms ease-out both;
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
    margin-top: 20px;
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

  @keyframes fade-in {
    from {
      opacity: 0;
    }
  }

  @keyframes spin {
    to {
      rotate: 360deg;
    }
  }

  @keyframes drift {
    to {
      translate: 0 calc(-100dvh - 120px);
      rotate: 240deg;
    }
  }

  @keyframes deal {
    from {
      translate: 0 -260px;
      scale: 0.6;
      opacity: 0;
    }
  }

  @keyframes float {
    0%,
    100% {
      translate: 0 0;
    }
    50% {
      translate: 0 -10px;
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
    flex-wrap: wrap;
    justify-content: space-between;
  }

  /* Beyond phone width the decoration cards show whole instead of running off the edge. */
  @media (min-width: 600px) {
    .home {
      overflow: visible;
    }

    .rays {
      --size: 1200px;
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

    .credit {
      grid-column: 1 / -1;
      margin-top: 48px;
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
