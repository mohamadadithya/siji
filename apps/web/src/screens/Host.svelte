<script lang="ts">
  import Character from '../cards/Character.svelte';
  import { qrPath } from '../lib/qr';
  import { strings } from '../strings';

  // The app opens this page at the phone's network address, which the other phones open too.
  const text = strings.host;
  const address = location.host;
  const online = location.hostname !== '127.0.0.1' && location.hostname !== 'localhost';
  const qr = qrPath(location.origin);

  // The app catches these addresses: the game opens in the browser, the app copies the address
  // (a plain http:// page has no clipboard), and the server stops.
  let copied = $state(false);
  const play = () => location.assign(`${location.origin}/`);
  const stop = () => location.assign('siji-host:stop');
  function copy() {
    location.assign('siji-host:copy');
    copied = true;
    setTimeout(() => (copied = false), 2000);
  }
</script>

<main class="screen host">
  <div class="decoration" aria-hidden="true">
    <span class="koral"><Character suit="koral" size={84} /></span>
    <span class="laut"><Character suit="laut" size={72} /></span>
  </div>

  <div class="heading">
    <p class="status"><span class="dot"></span>{text.running}</p>
    <h1>{text.title}</h1>
  </div>

  <div class="invite">
    {#if online}
      <svg
        class="qr"
        viewBox="-2 -2 {qr.size + 4} {qr.size + 4}"
        role="img"
        aria-label={text.qr(address)}
        shape-rendering="crispEdges"
      >
        <path d={qr.path} fill="var(--ink)" />
      </svg>
      <p class="label">{text.address}</p>
      <p class="address">{address}</p>
      <button class={['copy', { copied }]} onclick={copy} aria-live="polite">
        <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
          {#if copied}
            <path
              d="M4 11.5 L9 16.5 L18 6"
              fill="none"
              stroke="currentColor"
              stroke-width="3"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          {:else}
            <rect
              x="7"
              y="7"
              width="12"
              height="12"
              rx="3"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
            />
            <path
              d="M15 4.5 H6 A2.5 2.5 0 0 0 3.5 7 V15"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
            />
          {/if}
        </svg>
        <span>{copied ? text.copied : text.copy}</span>
      </button>
      <p>{text.scanHint}</p>
      <p>{text.sameWifi}</p>
    {:else}
      <p>{text.noNetwork}</p>
    {/if}
  </div>

  <div class="actions">
    <button class="button-primary" onclick={play}>{text.open}</button>
    <p class="note">{text.youToo}</p>
    <button class="button button-outline" onclick={stop}>{text.stop}</button>
  </div>
</main>

<style>
  .host {
    gap: 16px;
    padding: 24px 20px;
    --screen-bg: var(--kunyit);
  }

  .decoration span {
    position: absolute;
    animation: float 4s ease-in-out infinite alternate;
  }

  .koral {
    top: 18px;
    left: -10px;
    rotate: -12deg;
  }

  .laut {
    top: 40px;
    right: -6px;
    rotate: 14deg;
    animation-delay: -2s;
  }

  @keyframes float {
    to {
      translate: 0 -8px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .decoration span {
      animation: none;
    }
  }

  .heading {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    padding-top: 8px;
    text-align: center;
  }

  .status {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0;
    padding: 6px 14px;
    border-radius: 999px;
    background: var(--white);
    font-weight: 700;
    font-size: 15px;
    line-height: 20px;
  }

  .dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--laut);
    animation: pulse 1.6s ease-in-out infinite;
  }

  @keyframes pulse {
    50% {
      scale: 1.4;
      opacity: 0.6;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .dot {
      animation: none;
    }
  }

  h1 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 48px;
    line-height: 52px;
  }

  .invite {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 18px 24px 24px;
    border-radius: 36px;
    background: var(--white);
    text-align: center;
    font-size: 15px;
    line-height: 20px;
  }

  .invite p {
    margin: 0;
  }

  .qr {
    width: min(168px, 44vw);
    aspect-ratio: 1;
  }

  .label {
    font-weight: 600;
  }

  .invite .address {
    margin: 2px 0 6px;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 30px;
    line-height: 36px;
    overflow-wrap: anywhere;
  }

  .copy {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-width: 200px;
    min-height: 48px;
    margin-bottom: 8px;
    padding: 0 24px;
    border: 0;
    border-radius: 24px;
    background: var(--kunyit);
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 18px;
  }

  /* Copied: the button turns ink for a moment, so the change is seen as well as read. */
  .copy.copied {
    background: var(--ink);
    color: var(--white);
  }

  .copied svg {
    animation: pop 300ms cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  @keyframes pop {
    from {
      scale: 0.4;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .copied svg {
      animation: none;
    }
  }

  .actions {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: var(--push);
  }

  .note {
    margin: 0 0 8px;
    text-align: center;
    font-size: 15px;
    line-height: 20px;
  }
</style>
