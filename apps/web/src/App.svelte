<script lang="ts">
  import type { Level } from '@siji/bot';
  import { isOutdated, type Rules } from '@siji/engine';
  import { isRules, type CreateRoomResponse } from '@siji/protocol';
  import { GameClient } from './lib/game-client.svelte';
  import { setTrack } from './lib/music.svelte';
  import { screenIn, screenOut, type ScreenMotion } from './lib/motion';
  import { localGamePath, pathOf, roomPath, routeOf, type Page } from './lib/routes';
  import { theme } from './lib/theme.svelte';
  import Awning from './screens/Awning.svelte';
  import Game from './screens/Game.svelte';
  import Download from './screens/Download.svelte';
  import Home from './screens/Home.svelte';
  import HowToPlay from './screens/HowToPlay.svelte';
  import JoinRoom from './screens/JoinRoom.svelte';
  import Setup from './screens/Setup.svelte';
  import Splash from './screens/Splash.svelte';
  import { strings } from './strings';
  import { createLocalTransport, type LocalMatch } from './transport/local';
  import {
    createOnlineTransport,
    hasToken,
    isWatching,
    isWatchingAsAdult,
  } from './transport/online';

  type Screen = Page | 'joinRoom';
  const nameKey = 'siji:name';
  // The match on one device, saved after every change so a reload picks it up again.
  const localMatchKey = 'siji:local-match';
  // The splash shows once per browser, and only when the app opens at its home address.
  const splashKey = 'siji:splash';
  // Marks the history entries this app pushed, so a back button knows it can go back to one.
  const inApp = { inApp: true };
  // Deeper screens push in from the right; going back to a shallower one slides the other way.
  const depth = {
    splash: 0,
    home: 0,
    howToPlay: 1,
    localSetup: 1,
    botSetup: 1,
    createRoom: 1,
    download: 1,
    joinRoom: 1,
    game: 2,
  };

  let screen = $state<Screen>('home');
  let splash = $state(location.pathname === '/' && !localStorage.getItem(splashKey));
  let client = $state.raw<GameClient | null>(null);
  let code = $state('');
  let homeError = $state<string | null>(null);
  // The room just turned this player away as full; the join screen offers to watch.
  let roomFull = $state(false);
  // The room is for adults: the join screen asks to confirm, and joining says so to the room.
  let roomAdult = $state(false);
  // The choice on the setup screens, not remembered after a reload.
  let setupAdult = $state(false);
  let createError = $state<string | null>(null);
  let creating = $state(false);

  // A match shows once the room has answered, so the screen before it slides straight to the
  // lobby rather than to an empty screen first.
  const answered = $derived(
    client !== null && (client.view !== null || client.watching !== null || !client.online),
  );
  const shown = $derived.by((): keyof typeof depth => {
    if (answered) return 'game';
    if (splash) return 'splash';
    return screen;
  });
  // Read once per change, by the transitions; the last screen stays outside the reactive graph.
  let lastShown: keyof typeof depth = 'home';
  const screenMotion = $derived.by((): ScreenMotion => {
    const kind = depth[shown] < depth[lastShown] ? 'back' : 'forward';
    lastShown = shown;
    return kind;
  });

  // The address of the match on screen; going back during a match returns to it.
  let gamePath = '/';

  // Every page has its own address, so the browser's back button and reload work.
  function go(page: Page) {
    history.pushState(inApp, '', pathOf(page));
    screen = page;
  }

  function goTo(path: string) {
    if (location.pathname !== path) history.pushState(inApp, '', path);
  }

  // A page's back button follows the history when this app made it, otherwise goes home.
  function back() {
    if (history.state?.inApp) return history.back();
    history.replaceState(null, '', '/');
    screen = 'home';
  }

  function showAddress() {
    const route = routeOf(location.pathname);
    if (route && 'room' in route) return openRoom(route.room, route.watch);
    if (route && 'localGame' in route) return resumeLocal();
    if (!route) history.replaceState(null, '', '/');
    screen = route?.page ?? 'home';
  }

  // A match gets a history entry of its own, so the back button lands in this app even when the
  // page was opened straight from a link.
  function enterGame(path: string) {
    gamePath = path;
    history.pushState(inApp, '', path);
  }

  // A match is left from its menu: the back button keeps the player in it.
  function onPopState() {
    if (client) return history.pushState(inApp, '', gamePath);
    showAddress();
  }

  const saveLocal = (match: LocalMatch) =>
    localStorage.setItem(localMatchKey, JSON.stringify(match));

  function startLocal(names: string[], rules: Rules, bots?: Level) {
    enterGame(localGamePath);
    client = new GameClient(createLocalTransport({ names, rules, bots, onSave: saveLocal }), bots);
  }

  function startWithBots([name = '']: string[], rules: Rules, seats: number, level: Level) {
    startLocal([name, ...strings.bots.cast.slice(0, seats - 1)], rules, level);
  }

  // shortcut: the saved match is trusted as this device wrote it; a broken one sends the player
  // to the setup screen, and an edited one plays on as edited. Validate it if that ever matters.
  function readLocalMatch(): LocalMatch | null {
    try {
      const saved = JSON.parse(localStorage.getItem(localMatchKey) ?? 'null') as LocalMatch | null;
      // A match saved by an older version can lack rules added since, or have another board.
      const fits = saved && isRules(saved.state?.rules) && !isOutdated(saved.state.market ?? null);
      return fits ? saved : null;
    } catch {
      return null;
    }
  }

  function resumeLocal() {
    const saved = readLocalMatch();
    if (!saved?.state) {
      history.replaceState(null, '', pathOf('localSetup'));
      screen = 'localSetup';
      return;
    }
    enterGame(localGamePath);
    client = new GameClient(
      createLocalTransport({
        names: saved.names,
        rules: saved.state.rules,
        saved,
        onSave: saveLocal,
      }),
      saved.bots,
    );
  }

  // Without a name, the room is watched rather than joined.
  function connect(roomCode: string, name: string | null) {
    if (name !== null) localStorage.setItem(nameKey, name);
    roomFull = false;
    code = roomCode;
    // The room code stays in the address, so reloading or reopening the link rejoins the seat.
    enterGame(roomPath(roomCode));
    client = new GameClient(createOnlineTransport({ code: roomCode, name, adult: roomAdult }));
  }

  async function createRoom([name = '']: string[], rules: Rules, seats: number) {
    creating = true;
    createError = null;
    try {
      const response = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ rules, seats }),
      });
      if (response.status === 429) {
        createError = strings.errors.rate_limited;
        return;
      }
      if (!response.ok) throw new Error(`status ${response.status}`);
      const created = (await response.json()) as CreateRoomResponse;
      roomAdult = rules.adult;
      connect(created.code, name);
    } catch {
      createError = navigator.onLine ? strings.createRoom.failed : strings.createRoom.offline;
    } finally {
      creating = false;
    }
  }

  // A player with a seat in the room goes back to it, even from a link to watch.
  function openRoom(roomCode: string, watch = false) {
    code = roomCode;
    roomAdult = isWatchingAsAdult(roomCode);
    homeError = null;
    const name = localStorage.getItem(nameKey);
    if (name && hasToken(roomCode)) return connect(roomCode, name);
    if (watch || isWatching(roomCode)) return connect(roomCode, null);
    goTo(roomPath(roomCode));
    screen = 'joinRoom';
  }

  function exit(error: string | null = null) {
    client?.leave();
    client = null;
    localStorage.removeItem(localMatchKey);
    homeError = error;
    roomFull = false;
    roomAdult = false;
    history.replaceState(null, '', '/');
    screen = 'home';
  }

  // A full room offers to watch instead, and a room for adults asks for the player's age. A room that is gone, or refused for another reason,
  // sends the player home with the reason under the code field.
  $effect(() => {
    const failure = client?.error;
    if (failure === 'room_full' || failure === 'adult_room') {
      client?.leave();
      client = null;
      if (failure === 'room_full') roomFull = true;
      else roomAdult = true;
      goTo(roomPath(code));
      screen = 'joinRoom';
      return;
    }
    if (failure === 'room_closed') {
      code = '';
      // The host who closed the room knows why it is gone; a spectator has no view.
      const closedByMe = client?.view && client.host === client.view.seat;
      return exit(closedByMe ? null : strings.errors.room_closed);
    }
    const refusals = ['room_not_found', 'rate_limited', 'spectators_full'] as const;
    const refusal = refusals.find((reason) => reason === failure);
    if (refusal) exit(strings.errors[refusal]);
  });

  // Games for adults, and the screens that lead to one, move to the night market.
  const night = $derived.by(() => {
    if (client) return Boolean((client.view ?? client.watching)?.rules.adult ?? roomAdult);
    if (screen === 'joinRoom') return roomAdult;
    return setupAdult && (screen === 'localSetup' || screen === 'createRoom');
  });
  $effect(() => {
    const page = document.documentElement;
    theme.night = night;
    page.classList.toggle('night', night);
    // The browser's own bar takes the color of the walls.
    const wall = getComputedStyle(page).getPropertyValue('--warung');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', wall);
  });

  function leaveSplash() {
    localStorage.setItem(splashKey, 'shown');
    splash = false;
  }

  // Outside a match the menu tune plays, after the splash; inside one, the game screen decides.
  $effect(() => {
    if (!client) setTrack(splash ? null : 'menu');
  });

  showAddress();
</script>

<svelte:window onpopstate={onPopState} />

<Awning />
<div class="stage">
  {#key shown}
    <div class="layer" in:screenIn={{ kind: screenMotion }} out:screenOut={{ kind: screenMotion }}>
      {#if shown === 'splash'}
        <Splash onDone={leaveSplash} />
      {:else if shown === 'game' && client}
        <Game {client} {code} onExit={() => exit()} />
      {:else if screen === 'howToPlay'}
        <HowToPlay
          onBack={back}
          onTryLocal={() => go('localSetup')}
          onCreateRoom={() => go('createRoom')}
        />
      {:else if screen === 'download'}
        <Download onBack={back} />
      {:else if screen === 'localSetup'}
        <Setup
          mode="local"
          bind:adult={setupAdult}
          onStart={(names, rules) => startLocal(names, rules)}
          onBack={back}
        />
      {:else if screen === 'botSetup'}
        <Setup mode="bots" bind:adult={setupAdult} onStart={startWithBots} onBack={back} />
      {:else if screen === 'createRoom'}
        <Setup
          mode="room"
          bind:adult={setupAdult}
          onStart={createRoom}
          onBack={back}
          busy={creating || client !== null}
          error={createError}
        />
      {:else if screen === 'joinRoom'}
        <JoinRoom
          {code}
          name={localStorage.getItem(nameKey) ?? ''}
          full={roomFull}
          adult={roomAdult}
          onJoin={(name) => connect(code, name)}
          onWatch={() => connect(code, null)}
          onBack={() => exit()}
        />
      {:else}
        {#key homeError}
          <Home
            {code}
            error={homeError}
            onCreateRoom={() => go('createRoom')}
            onJoin={openRoom}
            onPlayOnOneDevice={() => go('localSetup')}
            onPlayBots={() => go('botSetup')}
            onHowToPlay={() => go('howToPlay')}
            onDownload={() => go('download')}
          />
        {/key}
      {/if}
    </div>
  {/key}
</div>
