<script lang="ts">
  import type { Rules } from '@siji/engine';
  import { GameClient } from './lib/game-client.svelte';
  import Game from './screens/Game.svelte';
  import Home from './screens/Home.svelte';
  import LocalSetup from './screens/LocalSetup.svelte';
  import { createLocalTransport } from './transport/local';

  let screen = $state<'home' | 'setup'>('home');
  let client = $state.raw<GameClient | null>(null);

  function start(names: [string, string], rules: Rules) {
    client = new GameClient(createLocalTransport({ names, rules }));
  }

  function exit() {
    client?.close();
    client = null;
    screen = 'home';
  }
</script>

{#if client}
  <Game {client} onExit={exit} />
{:else if screen === 'setup'}
  <LocalSetup onStart={start} onBack={() => (screen = 'home')} />
{:else}
  <Home onPlayOnOneDevice={() => (screen = 'setup')} />
{/if}
