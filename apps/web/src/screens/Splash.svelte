<script lang="ts">
  import Card from '../cards/Card.svelte';
  import { playSplash } from '../lib/music.svelte';
  import { strings } from '../strings';
  import Icon from './Icon.svelte';

  let { onDone }: { onDone: () => void } = $props();

  let started = $state(false);

  const letters = [...strings.title];
  // Confetti thrown from the card on the jingle's big chord.
  const confettiColors = ['--koral', '--laut', '--plum', '--card-back', '--white'];
  const confetti = Array.from({ length: 14 }, (_, index) => {
    const angle = (index / 14) * Math.PI * 2;
    const distance = 150 + (index % 3) * 40;
    return {
      x: Math.round(Math.cos(angle) * distance),
      y: Math.round(Math.sin(angle) * distance),
      color: `var(${confettiColors[index % confettiColors.length]})`,
      turn: index % 2 ? 540 : -540,
    };
  });

  // The jingle needs the tap itself, since browsers only start audio in answer to one.
  async function start() {
    if (started) return;
    started = true;
    await playSplash();
    onDone();
  }
</script>

<!-- Timed to the jingle: four motif notes 170 ms apart, then the big chord at 730 ms. -->
<main class={['screen splash', { started }]}>
  <div class="logo">
    <div class="rays" aria-hidden="true"></div>
    <div class="cards" aria-hidden="true">
      <div class="fan left"><Card suit="laut" face="reverse" width={130} /></div>
      <div class="fan right"><Card suit="plum" face="draw2" width={130} /></div>
      <div class="drop">
        <div class="float"><Card suit="koral" face="1" width={160} /></div>
      </div>
      {#each confetti as piece, index (index)}
        <span
          class="confetti"
          style:--x="{piece.x}px"
          style:--y="{piece.y}px"
          style:--turn="{piece.turn}deg"
          style:background={piece.color}
        ></span>
      {/each}
    </div>
    <h1 class="painted" aria-label={strings.title}>
      {#each letters as letter, index (index)}
        <span aria-hidden="true" style:--i={index}>{letter}</span>
      {/each}
    </h1>
  </div>
  <!-- svelte-ignore a11y_autofocus -->
  <button class="button-primary" autofocus disabled={started} onclick={start}>
    <Icon name="play" />
    {strings.splash.start}
  </button>
</main>

<style>
  .splash {
    --screen-bg: var(--warung);
    --chord: 730ms;
    align-items: center;
    padding: 0 24px 48px;
  }

  .logo {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    margin: auto 0;
  }

  /* Slow sun rays behind the logo, fading out toward the edges. */
  .rays {
    position: absolute;
    top: 116px;
    left: 50%;
    --size: 760px;
    width: var(--size);
    height: var(--size);
    margin: calc(var(--size) / -2) 0 0 calc(var(--size) / -2);
    background: repeating-conic-gradient(var(--warung-light) 0deg 9deg, transparent 9deg 24deg);
    mask: radial-gradient(circle, black 15%, transparent 62%);
    animation:
      fade-in 900ms ease-out both,
      spin 40s linear infinite;
  }

  .cards {
    position: relative;
    width: 160px;
    height: 232px;
  }

  .fan {
    position: absolute;
    top: 24px;
    left: 15px;
    animation: fan-out 600ms 250ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }

  .left {
    --to-x: -92px;
    --to-turn: -16deg;
  }

  .right {
    --to-x: 92px;
    --to-turn: 16deg;
  }

  .drop {
    position: relative;
    perspective: 800px;
    animation: drop 700ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }

  .float {
    animation: float 3.2s 900ms ease-in-out infinite;
  }

  .confetti {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 12px;
    height: 18px;
    margin: -9px 0 0 -6px;
    border-radius: 3px;
    opacity: 0;
  }

  /* Positioned, so it stays above the rays. */
  h1 {
    position: relative;
    display: flex;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 128px;
    line-height: 112px;
    letter-spacing: 1px;
  }

  h1 span {
    display: inline-block;
    animation: pop-in 500ms calc(500ms + var(--i) * 90ms) cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }

  button {
    align-self: stretch;
    animation:
      rise 500ms 900ms ease-out both,
      invite 1.8s 1.6s ease-in-out infinite;
  }

  /* The tap: the letters hop with the motif, then the card spins on the chord and throws
     confetti while the fan opens wider and the rays grow. */
  .started h1 span {
    animation: hop 340ms calc(var(--i) * 170ms) cubic-bezier(0.3, 0, 0.3, 1);
  }

  .started .float {
    animation: spin-pop 800ms var(--chord) cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }

  .started .fan {
    animation: fan-wide 700ms var(--chord) cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }

  .started .confetti {
    animation: burst 1100ms var(--chord) cubic-bezier(0.2, 0.7, 0.4, 1) both;
  }

  .started .rays {
    animation: spin 40s linear infinite;
    scale: 1.3;
    transition: scale 900ms var(--chord) cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  .started button {
    animation: none;
    opacity: 0;
    transition: opacity 300ms;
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

  @keyframes drop {
    from {
      translate: 0 -120vh;
      rotate: -30deg;
    }
    to {
      translate: 0 0;
      rotate: -6deg;
    }
  }

  @keyframes float {
    0%,
    100% {
      translate: 0 0;
      rotate: 0deg;
    }
    50% {
      translate: 0 -8px;
      rotate: 2deg;
    }
  }

  @keyframes fan-out {
    from {
      translate: 0 80px;
      rotate: 0deg;
      opacity: 0;
    }
    to {
      translate: var(--to-x) 0;
      rotate: var(--to-turn);
      opacity: 1;
    }
  }

  @keyframes fan-wide {
    from {
      translate: var(--to-x) 0;
      rotate: var(--to-turn);
    }
    to {
      translate: calc(var(--to-x) * 1.25) -10px;
      rotate: calc(var(--to-turn) * 1.6);
    }
  }

  @keyframes pop-in {
    from {
      scale: 0;
      opacity: 0;
    }
    to {
      scale: 1;
      opacity: 1;
    }
  }

  @keyframes hop {
    40% {
      translate: 0 -28px;
      scale: 1.08 0.94;
    }
  }

  @keyframes spin-pop {
    0% {
      scale: 1;
      rotate: y 0deg;
    }
    50% {
      scale: 1.18;
    }
    100% {
      scale: 1.08;
      rotate: y 360deg;
    }
  }

  @keyframes burst {
    0% {
      translate: 0 0;
      rotate: 0deg;
      opacity: 1;
    }
    70% {
      opacity: 1;
    }
    100% {
      translate: var(--x) var(--y);
      rotate: var(--turn);
      opacity: 0;
    }
  }

  @keyframes rise {
    from {
      translate: 0 24px;
      opacity: 0;
    }
  }

  /* A soft ring that keeps asking for the tap. */
  @keyframes invite {
    0%,
    100% {
      box-shadow: 0 0 0 0 color-mix(in srgb, var(--ink) 35%, transparent);
    }
    60% {
      box-shadow: 0 0 0 14px transparent;
    }
  }

  /* Wider than the column: the rays reach past it instead of being cut at its edges. */
  @media (min-width: 481px) {
    .splash {
      overflow: visible;
    }

    .rays {
      --size: 1400px;
    }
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
