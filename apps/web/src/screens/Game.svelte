<script lang="ts">
  import { isCounting, isRefusing, nextSeat, sameTeam, type Color, type Seat } from '@siji/engine';
  import { cardLabel } from '../cards/fromEngine';
  import type { GameClient } from '../lib/game-client.svelte';
  import { strings } from '../strings';
  import Chat from './Chat.svelte';
  import ChatButton from './ChatButton.svelte';
  import ColorPicker from './ColorPicker.svelte';
  import CountingTable from './CountingTable.svelte';
  import Dare from './Dare.svelte';
  import Disconnected from './Disconnected.svelte';
  import Lobby from './Lobby.svelte';
  import Offline from './Offline.svelte';
  import { screenIn, screenOut, type ScreenMotion } from '../lib/motion';
  import { teammates } from '../lib/teams';
  import { setTrack, type Track } from '../lib/music.svelte';
  import { playCues } from '../lib/sound.svelte';
  import HowToPlay from './HowToPlay.svelte';
  import PassDevice from './PassDevice.svelte';
  import Penalty from './Penalty.svelte';
  import RacingTable from './RacingTable.svelte';
  import RefusingTable from './RefusingTable.svelte';
  import Results from './Results.svelte';
  import RulesEditor from './RulesEditor.svelte';
  import SwapPicker from './SwapPicker.svelte';
  import Table from './Table.svelte';
  import TradingTable from './TradingTable.svelte';
  import Watch from './Watch.svelte';

  // `code` is set for an online room, for the lobby and the invite link.
  let {
    client,
    code = '',
    onExit,
  }: { client: GameClient; code?: string; onExit: () => void } = $props();

  // A wild card waiting for its color, or a 7 waiting for who to swap with; either is dropped by
  // itself once the state moves on.
  let picking = $state<{ cardId: string; rev: number; what: 'color' | 'swap' } | null>(null);
  const view = $derived(client.view);
  const current = $derived(picking && picking.rev === view?.rev ? picking : null);
  const pickingFor = $derived(current?.what === 'color' ? current.cardId : null);
  const swappingFor = $derived(current?.what === 'swap' ? current.cardId : null);
  const nextName = $derived(view ? client.nameOf(nextSeat(view, view.seat)) : '');
  const fromName = $derived(view?.pending ? client.nameOf(view.pending.from) : '');
  const awayNames = $derived(strings.joinNames(client.away.map((seat) => client.nameOf(seat))));
  // After the pause, the players still here go on without the ones away, if they still have
  // someone to play against.
  const goOn = $derived.by(() => {
    if (!view) return false;
    const here = view.out.flatMap((out, index) => {
      const seat = index as Seat;
      return out || client.away.includes(seat) ? [] : [seat];
    });
    return here.some((seat) => !sameTeam(view, seat, here[0] ?? seat));
  });
  // Someone who only judges sees the table like a spectator, until there is a dare.
  const judging = $derived(view !== null && view.judge?.seat === view.seat);
  const watched = $derived(client.watching ?? (judging ? view : null));
  const swapChoices = $derived(
    view
      ? view.handCounts
          .map((count, index) => ({
            seat: index as Seat,
            name: client.nameOf(index as Seat),
            count,
            mate: view.teams !== null && sameTeam(view, view.seat, index as Seat),
          }))
          .filter((player) => player.seat !== view.seat && !view.out[player.seat])
      : [],
  );

  const lastMove = $derived.by(() => {
    if (view && isCounting(view.rules)) return lastMatches(view.seat);
    const played = client.lastPlayed;
    if (!played || !view || played.seat === view.seat) return null;
    return strings.passDevice.lastMove(client.nameOf(played.seat), cardLabel(played.card));
  });

  // Two cards in one color made the player who takes the phone draw a card.
  function lastMatches(seat: Seat) {
    const last = client.lastTurn;
    if (!last || last.seat === seat) return null;
    const count = last.matches.reduce((sum, { cards }) => sum + cards.length, 0);
    const drawn = last.matches.filter(({ cards, sameColor }) => sameColor && cards.length === 2);
    return strings.passDevice.lastMatches(client.nameOf(last.seat), count, drawn.length);
  }

  // Only the players of a room chat: not on one device, and not as a spectator.
  const chat = $derived(code && !client.watching ? chatButton : undefined);

  const gameOf = $derived((client.watching ?? view)?.rules.game ?? 'siji');
  // The guide covers the table while the match goes on underneath.
  let helping = $state(false);
  // The host changes the rules between matches. The editor closes by itself once a match starts.
  let editingRules = $state(false);
  const hosting = $derived(view !== null && client.host === view.seat);
  const betweenMatches = $derived(view?.phase === 'lobby' || view?.phase === 'matchOver');

  $effect(() => playCues(client.cues));

  // Around one phone, whoever plays the card first sees it land on the table, and a verdict stays
  // up before the phone moves on.
  const showsDare = $derived.by(() => {
    if (!view) return false;
    if (code) return view.dare !== null;
    if (view.dare) return view.turn === view.seat;
    return client.events.some((event) => event.type === 'judged');
  });

  // Which screen shows; a change of screen is what plays the screen transition.
  const screen = $derived.by(() => {
    if (helping) return 'help';
    if (editingRules && hosting && betweenMatches && client.online) return 'rules';
    if (!client.online) return 'offline';
    if (client.watching) return 'watch';
    if (!view) return 'waiting';
    if (view.phase === 'lobby') return 'lobby';
    if (view.phase === 'paused') return 'paused';
    const over = view.phase === 'roundOver' || view.phase === 'matchOver';
    if (over) return client.arriving ? 'table' : 'results';
    if (client.covered) return 'passDevice';
    if (pickingFor) return 'colorPicker';
    if (swappingFor) return 'swapPicker';
    if (view.phase === 'respond' && view.turn === view.seat) return 'penalty';
    if (showsDare) return 'dare';
    return judging ? 'watch' : 'table';
  });

  // The menu tune plays in the lobby and the game tune during the match. The results are left
  // to the win and lose jingles.
  const track = $derived.by((): Track | null => {
    const phase = (client.watching ?? view)?.phase ?? 'lobby';
    if (phase === 'lobby') return 'menu';
    if (phase === 'roundOver' || phase === 'matchOver') return null;
    return 'game';
  });
  $effect(() => setTrack(track));

  // How the screen changes depends on where it comes from. The last screen is kept outside the
  // reactive graph; this is read once per change, by the transitions.
  let lastScreen = '';
  const sheets = ['colorPicker', 'swapPicker', 'penalty', 'dare'];
  const screenMotion = $derived.by((): ScreenMotion => {
    const [from, to] = [lastScreen, screen];
    lastScreen = to;
    if (from === 'passDevice' || to === 'passDevice') return 'flip';
    if (sheets.includes(to) && !sheets.includes(from)) return 'sheetUp';
    if (sheets.includes(from) && !sheets.includes(to)) return 'sheetDown';
    if (to === 'help' || to === 'rules') return 'forward';
    if (from === 'help' || from === 'rules') return 'back';
    return 'rise';
  });

  function pickWild(cardId: string) {
    if (view) picking = { cardId, rev: view.rev, what: 'color' };
  }

  function pickSwap(cardId: string) {
    if (view) picking = { cardId, rev: view.rev, what: 'swap' };
  }

  function pickColor(color: Color) {
    if (pickingFor) client.play(pickingFor, color);
    picking = null;
  }

  function swapWith(seat: Seat) {
    if (swappingFor) client.play(swappingFor, undefined, seat);
    picking = null;
  }
</script>

{#snippet chatButton()}
  <ChatButton {client} />
{/snippet}

<!-- Outside the screens, so a new screen does not close it. -->
{#if chat}<Chat {client} />{/if}

<!-- Always there, so a screen reader announces it when it fills. -->
<div class="connection" role="status">
  {#if client.slow && client.online}<p>{strings.offline.slow}</p>{/if}
</div>

<div class="stage">
  {#key screen}
    <div class="layer" in:screenIn={{ kind: screenMotion }} out:screenOut={{ kind: screenMotion }}>
      {#if screen === 'help'}
        <HowToPlay game={gameOf} onBack={() => (helping = false)} />
      {:else if screen === 'rules' && view}
        <RulesEditor
          rules={view.rules}
          players={view.handCounts.length}
          people={client.names.filter(Boolean).length - client.bots.length}
          withBots={client.botLevel !== undefined}
          onSave={(rules) => {
            client.setRules(rules);
            editingRules = false;
          }}
          onBack={() => (editingRules = false)}
        />
      {:else if screen === 'offline'}
        <Offline {onExit} />
      {:else if screen === 'watch' && watched}
        <Watch
          view={watched}
          {judging}
          {chat}
          names={client.names}
          rolled={client.rolled}
          dice={client.dice}
          recent={client.recent}
          events={client.events}
          away={client.away}
          {code}
          matchEnds={client.matchEnds}
          {onExit}
        />
      {:else if !view}
        <!-- Waiting for the first state. -->
      {:else if screen === 'lobby'}
        <Lobby
          {view}
          names={client.names}
          bots={client.bots}
          botLevel={client.botLevel}
          spectators={client.spectators}
          {code}
          host={client.host ?? view.seat}
          {chat}
          onStart={() => client.signal('start')}
          onEditRules={() => (editingRules = true)}
          onBots={(level) => client.setBots(level)}
          onCloseRoom={() => client.closeRoom()}
          {onExit}
        />
      {:else if screen === 'paused'}
        <Disconnected
          name={awayNames}
          {goOn}
          {code}
          deadline={client.deadline}
          {chat}
          onEnd={() => client.signal('end')}
          {onExit}
        />
      {:else if screen === 'results'}
        <Results
          {view}
          names={client.names}
          {chat}
          onNext={() => client.signal('next')}
          botLevel={client.botLevel}
          oneDevice={!code}
          onPunish={(index, kind) => client.punish(index, kind)}
          onSwapCard={(index) => client.swapCard(index)}
          {onExit}
          nextRules={client.host !== undefined && view.phase === 'matchOver' ? view.rules : null}
          onEditRules={hosting && view.phase === 'matchOver' ? () => (editingRules = true) : null}
          onBots={(level) => client.setBots(level)}
          onCloseRoom={() => client.closeRoom()}
        />
      {:else if screen === 'passDevice'}
        <PassDevice
          name={client.nameOf(view.seat)}
          teammates={teammates(view, view.seat, client.names)}
          {lastMove}
          onReveal={() => client.signal('reveal')}
        />
      {:else if screen === 'colorPicker' && pickingFor}
        <ColorPicker
          hand={view.hand.filter((card) => card.id !== pickingFor)}
          opponentName={nextName}
          onPick={pickColor}
          onCancel={() => (picking = null)}
        />
      {:else if screen === 'swapPicker'}
        <SwapPicker players={swapChoices} onPick={swapWith} onCancel={() => (picking = null)} />
      {:else if screen === 'penalty'}
        <Penalty {view} {client} {fromName} onWild={pickWild} />
      {:else if screen === 'dare'}
        <Dare {view} {client} oneDevice={!code} {chat} onHelp={() => (helping = true)} {onExit} />
      {:else if isCounting(view.rules)}
        <CountingTable {view} {client} {chat} onHelp={() => (helping = true)} {onExit} />
      {:else if view.race}
        <RacingTable
          {view}
          race={view.race}
          {client}
          oneDevice={!code && !client.botLevel}
          {chat}
          onHelp={() => (helping = true)}
          {onExit}
        />
      {:else if view.market}
        <TradingTable
          {view}
          market={view.market}
          {client}
          oneDevice={!code && !client.botLevel}
          {chat}
          onHelp={() => (helping = true)}
          {onExit}
        />
      {:else if isRefusing(view.rules)}
        <RefusingTable
          {view}
          {client}
          oneDevice={!code && !client.botLevel}
          {chat}
          onHelp={() => (helping = true)}
          {onExit}
        />
      {:else}
        <Table
          {view}
          {client}
          {chat}
          onWild={pickWild}
          onSwap={pickSwap}
          onHelp={() => (helping = true)}
          {onExit}
        />
      {/if}
    </div>
  {/key}
</div>

<style>
  /* On the awning, which covers nothing, and never in the way of a tap. */
  .connection {
    position: fixed;
    top: max(6px, env(safe-area-inset-top));
    left: 50%;
    z-index: 6;
    translate: -50% 0;
    pointer-events: none;
  }

  .connection p {
    margin: 0;
    padding: 4px 14px;
    border: 3px solid var(--ink);
    border-radius: 999px;
    background: var(--white);
    color: var(--ink);
    font-weight: 700;
    font-size: 15px;
    line-height: 20px;
    white-space: nowrap;
  }
</style>
