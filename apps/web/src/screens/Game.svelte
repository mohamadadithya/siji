<script lang="ts">
  import type { Color } from '@siji/engine';
  import { cardLabel } from '../cards/fromEngine';
  import type { GameClient } from '../lib/game-client.svelte';
  import { strings } from '../strings';
  import ColorPicker from './ColorPicker.svelte';
  import Disconnected from './Disconnected.svelte';
  import Lobby from './Lobby.svelte';
  import Offline from './Offline.svelte';
  import { playCues } from '../lib/sound.svelte';
  import HowToPlay from './HowToPlay.svelte';
  import PassDevice from './PassDevice.svelte';
  import Penalty from './Penalty.svelte';
  import Results from './Results.svelte';
  import Table from './Table.svelte';

  // `code` is set for an online room, for the lobby and the invite link.
  let {
    client,
    code = '',
    onExit,
  }: { client: GameClient; code?: string; onExit: () => void } = $props();

  // A wild card waiting for its color; dropped by itself once the state moves on.
  let picking = $state<{ cardId: string; rev: number } | null>(null);
  const view = $derived(client.view);
  const pickingFor = $derived(picking && picking.rev === view?.rev ? picking.cardId : null);
  const opponentName = $derived(view ? client.names[view.seat === 0 ? 1 : 0] : '');

  const lastMove = $derived.by(() => {
    const played = client.lastPlayed;
    if (!played || !view || played.seat === view.seat) return null;
    return strings.passDevice.lastMove(client.names[played.seat], cardLabel(played.card));
  });

  // The guide covers the table while the match goes on underneath.
  let helping = $state(false);

  $effect(() => playCues(client.cues));

  function pickWild(cardId: string) {
    if (view) picking = { cardId, rev: view.rev };
  }

  function pickColor(color: Color) {
    if (pickingFor) client.play(pickingFor, color);
    picking = null;
  }
</script>

{#if helping}
  <HowToPlay onBack={() => (helping = false)} />
{:else if !client.online}
  <Offline {onExit} />
{:else if view}
  {#if view.phase === 'lobby'}
    <Lobby {view} names={client.names} {code} {onExit} />
  {:else if view.phase === 'paused'}
    <Disconnected
      name={opponentName}
      {code}
      deadline={client.deadline}
      onEnd={() => client.signal('end')}
      {onExit}
    />
  {:else if view.phase === 'roundOver' || view.phase === 'matchOver'}
    <Results {view} names={client.names} onNext={() => client.signal('next')} {onExit} />
  {:else if client.covered}
    <PassDevice
      name={client.names[view.seat]}
      {lastMove}
      onReveal={() => client.signal('reveal')}
    />
  {:else if pickingFor}
    <ColorPicker
      hand={view.hand.filter((card) => card.id !== pickingFor)}
      {opponentName}
      onPick={pickColor}
      onCancel={() => (picking = null)}
    />
  {:else if view.phase === 'respond' && view.turn === view.seat}
    <Penalty {view} {client} {opponentName} onWild={pickWild} />
  {:else}
    <Table
      {view}
      {client}
      {opponentName}
      onWild={pickWild}
      onHelp={() => (helping = true)}
      {onExit}
    />
  {/if}
{/if}
