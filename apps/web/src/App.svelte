<script lang="ts">
  import type { Rules } from '@siji/engine';
  import { roomCodePattern, type CreateRoomResponse } from '@siji/protocol';
  import { GameClient } from './lib/game-client.svelte';
  import Game from './screens/Game.svelte';
  import Home from './screens/Home.svelte';
  import HowToPlay from './screens/HowToPlay.svelte';
  import JoinRoom from './screens/JoinRoom.svelte';
  import Setup from './screens/Setup.svelte';
  import { strings } from './strings';
  import { createLocalTransport } from './transport/local';
  import { createOnlineTransport, hasToken } from './transport/online';

  type Screen = 'home' | 'howToPlay' | 'localSetup' | 'createRoom' | 'joinRoom';
  const nameKey = 'siji:name';

  let screen = $state<Screen>('home');
  let client = $state.raw<GameClient | null>(null);
  let code = $state('');
  let homeError = $state<string | null>(null);
  let createError = $state<string | null>(null);
  let creating = $state(false);

  // The room code stays in the address, so reloading or reopening the link rejoins the seat.
  function setAddress(roomCode: string) {
    history.replaceState(null, '', roomCode ? `/?room=${roomCode}` : '/');
  }

  function startLocal(names: string[], rules: Rules) {
    client = new GameClient(
      createLocalTransport({ names: [names[0] ?? '', names[1] ?? ''], rules }),
    );
  }

  function connect(roomCode: string, name: string) {
    localStorage.setItem(nameKey, name);
    code = roomCode;
    setAddress(roomCode);
    client = new GameClient(createOnlineTransport({ code: roomCode, name }));
  }

  async function createRoom([name = '']: string[], rules: Rules) {
    creating = true;
    createError = null;
    try {
      const response = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ rules }),
      });
      if (!response.ok) throw new Error(`status ${response.status}`);
      const created = (await response.json()) as CreateRoomResponse;
      connect(created.code, name);
    } catch {
      createError = navigator.onLine ? strings.createRoom.failed : strings.createRoom.offline;
    } finally {
      creating = false;
    }
  }

  function openRoom(roomCode: string) {
    code = roomCode;
    homeError = null;
    const name = localStorage.getItem(nameKey);
    if (name && hasToken(roomCode)) connect(roomCode, name);
    else screen = 'joinRoom';
  }

  function exit(error: string | null = null) {
    client?.leave();
    client = null;
    homeError = error;
    setAddress('');
    screen = 'home';
  }

  // A room that is gone or full sends the player home, with the reason under the code field.
  $effect(() => {
    const failure = client?.error;
    if (failure === 'room_not_found' || failure === 'room_full') exit(strings.errors[failure]);
  });

  const linked = new URLSearchParams(location.search).get('room')?.toUpperCase() ?? '';
  if (roomCodePattern.test(linked)) openRoom(linked);
</script>

{#if client}
  <Game {client} {code} onExit={() => exit()} />
{:else if screen === 'howToPlay'}
  <HowToPlay
    onBack={() => (screen = 'home')}
    onTryLocal={() => (screen = 'localSetup')}
    onCreateRoom={() => (screen = 'createRoom')}
  />
{:else if screen === 'localSetup'}
  <Setup players={2} onStart={startLocal} onBack={() => (screen = 'home')} />
{:else if screen === 'createRoom'}
  <Setup
    players={1}
    onStart={createRoom}
    onBack={() => (screen = 'home')}
    busy={creating}
    error={createError}
  />
{:else if screen === 'joinRoom'}
  <JoinRoom
    {code}
    name={localStorage.getItem(nameKey) ?? ''}
    onJoin={(name) => connect(code, name)}
    onBack={() => exit()}
  />
{:else}
  {#key homeError}
    <Home
      {code}
      error={homeError}
      onCreateRoom={() => (screen = 'createRoom')}
      onJoin={openRoom}
      onPlayOnOneDevice={() => (screen = 'localSetup')}
      onHowToPlay={() => (screen = 'howToPlay')}
    />
  {/key}
{/if}
