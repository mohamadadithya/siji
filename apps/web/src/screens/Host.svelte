<script lang="ts">
  import { hostRoomsPath, type RoomSummary } from '@siji/protocol';
  import Awning from './Awning.svelte';
  import Character from '../cards/Character.svelte';
  import { qrPath, wifiQrText } from '../lib/qr';
  import { strings } from '../strings';
  import { watchPath } from '../lib/routes';
  import Avatar from './Avatar.svelte';
  import Icon from './Icon.svelte';

  // The app opens this page at the phone's network address, which the other phones open too.
  const text = strings.host;
  const address = location.host;
  const online = location.hostname !== '127.0.0.1' && location.hostname !== 'localhost';
  const qr = qrPath(location.origin);
  // The app adds its hotspot's name and password to the address while the hotspot is on.
  const params = new URLSearchParams(location.search);
  const wifi = params.get('wifi');
  const wifiPassword = params.get('password');
  const wifiQr =
    wifi === null
      ? null
      : qrPath(wifiQrText(wifi, wifiPassword, params.get('security') ?? undefined));

  // The app catches these addresses: the game opens in the browser, the app copies the address
  // (a plain http:// page has no clipboard), and the server stops.
  let copied = $state(false);
  const play = () => location.assign(`${location.origin}/`);
  const watch = (code: string) => location.assign(`${location.origin}${watchPath(code)}`);
  const stop = () => location.assign('siji-host:stop');
  const startHotspot = () => location.assign('siji-host:hotspot');
  const stopHotspot = () => location.assign('siji-host:wifi');
  // The app adds the newer version it found on the release, and installs it on request.
  const update = params.get('update');
  const version = params.get('version');
  const startUpdate = () => location.assign('siji-host:update');
  // shortcut: asks every 2 s instead of being told, fine for a few rooms; push over a
  // WebSocket if the list ever needs to be instant.
  let rooms = $state<RoomSummary[]>([]);
  async function refresh() {
    try {
      const response = await fetch(hostRoomsPath, { cache: 'no-store' });
      if (response.ok) rooms = (await response.json()) as RoomSummary[];
    } catch {
      // The server is stopping; the list keeps what it last showed.
    }
  }
  $effect(() => {
    void refresh();
    const timer = setInterval(refresh, 2000);
    return () => clearInterval(timer);
  });

  function copy() {
    location.assign('siji-host:copy');
    copied = true;
    setTimeout(() => (copied = false), 2000);
  }
</script>

<Awning />
<main class="screen host">
  <div class="decoration" aria-hidden="true">
    <span class="koral"><Character suit="koral" size={84} /></span>
    <span class="laut"><Character suit="laut" size={72} /></span>
  </div>

  <div class="heading">
    <p class="status"><span class="dot"></span>{text.running}</p>
    <h1 class="painted">{text.title}</h1>
  </div>

  {#if update !== null}
    <div class="update" role="status">
      <h2>{text.update(update)}</h2>
      <p>{text.updateHint}</p>
      <button class="button-primary" onclick={startUpdate}>
        <Icon name="download" />
        {text.updateButton}
      </button>
    </div>
  {/if}

  {#if wifi !== null && wifiQr !== null}
    <div class="invite">
      <h2 class="step"><span class="number" aria-hidden="true">1</span>{text.wifiStep}</h2>
      <svg
        class="qr"
        viewBox="-2 -2 {wifiQr.size + 4} {wifiQr.size + 4}"
        role="img"
        aria-label={text.wifiQr(wifi)}
        shape-rendering="crispEdges"
      >
        <path d={wifiQr.path} fill="var(--ink)" />
      </svg>
      <p class="label">{text.wifiName}</p>
      <p class="address">{wifi}</p>
      {#if wifiPassword !== null}
        <p class="label">{text.wifiPassword}</p>
        <p class="address">{wifiPassword}</p>
      {/if}
      <p>{text.wifiHint}</p>
      <p>{text.noInternet}</p>
      <button class="button hotspot" onclick={stopHotspot}>
        <Icon name="wifi" />
        {text.stopHotspot}
      </button>
    </div>
  {/if}

  <div class="invite">
    {#if wifi !== null}
      <h2 class="step"><span class="number" aria-hidden="true">2</span>{text.openStep}</h2>
    {/if}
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
      <p>{wifi === null ? text.scanHint : text.scanAfterWifi}</p>
      {#if wifi === null}<p>{text.sameWifi}</p>{/if}
    {:else}
      <p>{text.noNetwork}</p>
    {/if}
    <!-- The app gives the page 127.0.0.1 when this phone has not joined a Wi-Fi. -->
    {#if wifi === null && !online}
      <button class="button hotspot" onclick={startHotspot}>
        <Icon name="wifi" />
        {text.startHotspot}
      </button>
    {/if}
  </div>

  <section class="rooms" aria-labelledby="rooms-title">
    <h2 id="rooms-title">{text.rooms}</h2>
    {#each rooms as room (room.code)}
      <div class="room">
        <div class="room-head">
          <span class="code">{text.room(room.code)}</span>
          <span class="state {room.status}">{text.status[room.status]}</span>
        </div>
        <p class="seats">{text.seats(room.players.length, room.seats, room.spectators)}</p>
        <ul>
          {#each room.players as player (player.seat)}
            <li class={{ away: !player.online }}>
              <Avatar name={player.name} seat={player.seat} size={32} />
              <span class="name">{player.name}</span>
              {#if !player.online}<span class="away-label">{text.away}</span>{/if}
            </li>
          {/each}
        </ul>
        {#if room.status !== 'waiting'}
          <button
            class="button watch"
            aria-label={text.watchRoom(room.code)}
            onclick={() => watch(room.code)}
          >
            <Icon name="eye" />
            {text.watch}
          </button>
        {/if}
      </div>
    {:else}
      <p class="empty">{text.noRooms}</p>
    {/each}
  </section>

  <div class="actions">
    <button class="button-primary" onclick={play}><Icon name="play" /> {text.open}</button>
    <p class="note">{text.youToo}</p>
    <button class="button" onclick={stop}><Icon name="power" /> {text.stop}</button>
    {#if version !== null}<p class="version">{text.version(version)}</p>{/if}
  </div>
</main>

<style>
  .host {
    gap: 16px;
    padding: 24px 20px;
    --screen-bg: var(--warung);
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
    border: var(--edge);
    border-radius: 999px;
    background: var(--cloth);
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
    border: var(--edge);
    border-radius: 16px;
    background: var(--cloth);
    box-shadow: var(--lift);
    text-align: center;
    font-size: 15px;
    line-height: 20px;
  }

  .update {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 20px 24px 24px;
    border: var(--edge);
    border-radius: 16px;
    background: var(--cloth);
    box-shadow: var(--lift);
  }

  .update h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 22px;
    line-height: 26px;
  }

  .update p {
    margin: 0;
    font-size: 15px;
    line-height: 21px;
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

  .step {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 8px;
  }

  .number {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--ink);
    color: var(--white);
    font-size: 18px;
  }

  .hotspot {
    padding-inline: 16px;
    min-height: 48px;
    margin-top: 8px;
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
    border: var(--edge);
    border-radius: 14px;
    background: var(--kunyit);
    box-shadow: var(--lift);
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

  .rooms {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 22px;
    line-height: 28px;
  }

  .room {
    padding: 14px 18px;
    border: var(--edge);
    border-radius: 14px;
    background: var(--cloth);
  }

  .room-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .code {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 18px;
    letter-spacing: 0.04em;
  }

  .state {
    padding: 2px 10px;
    border-radius: 999px;
    background: var(--ink);
    color: var(--white);
    font-weight: 700;
    font-size: 13px;
    line-height: 20px;
  }

  .state.waiting {
    background: var(--kunyit);
    color: var(--ink);
  }

  .seats {
    margin: 2px 0 8px;
    font-size: 14px;
    line-height: 20px;
  }

  .room ul {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .room li {
    display: flex;
    align-items: center;
    gap: 10px;
    font-weight: 600;
  }

  .name {
    flex: 1 1 auto;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .away :global(.avatar) {
    filter: grayscale(1);
  }

  .away-label {
    font-size: 14px;
  }

  .watch {
    width: 100%;
    min-height: 44px;
    margin-top: 12px;
    background: var(--kunyit);
  }

  .empty {
    margin: 0;
    font-size: 15px;
    line-height: 20px;
  }

  .actions {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: var(--push);
  }

  .version {
    margin: 4px 0 0;
    text-align: center;
    font-size: 14px;
    line-height: 20px;
  }

  .note {
    margin: 0 0 8px;
    text-align: center;
    font-size: 15px;
    line-height: 20px;
  }
</style>
