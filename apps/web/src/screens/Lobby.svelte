<script lang="ts">
  import type { Level } from '@siji/bot';
  import {
    canTeamUp,
    darePeople,
    hasDares,
    teamsFor,
    type PlayerView,
    type Seat,
  } from '@siji/engine';
  import type { Snippet } from 'svelte';
  import { popIn } from '../lib/motion';
  import { qrPath } from '../lib/qr';
  import { canShareRoom, roomLink, shareRoom } from '../lib/room-link';
  import { rulesSummary } from '../lib/rules';
  import { strings } from '../strings';
  import CloseRoom from './CloseRoom.svelte';
  import Icon from './Icon.svelte';
  import RoomBots from './RoomBots.svelte';

  let {
    view,
    names,
    bots,
    botLevel,
    spectators,
    code,
    host,
    chat,
    onStart,
    onEditRules,
    onBots,
    onCloseRoom,
    onExit,
  }: {
    view: PlayerView;
    names: string[];
    bots: Seat[];
    botLevel: Level | undefined;
    spectators: number;
    code: string;
    host: Seat;
    chat?: Snippet;
    onStart: () => void;
    onEditRules: () => void;
    onBots: (level: Level | null) => void;
    onCloseRoom: () => void;
    onExit: () => void;
  } = $props();

  // A room for two starts by itself once a friend is in, and with WANI! cards someone to judge, who
  // has the last seat. With a bot, or in a bigger room, it is
  // started by the host, the first seated player, once at least two are in. The host also sets the rules.
  const seated = $derived(names.filter(Boolean));
  const players = $derived(view.handCounts.length);
  const dares = $derived(hasDares(view.rules));
  const hosting = $derived(host === view.seat);
  // The teams as they would be if the match started now.
  const teams = $derived(
    view.rules.teams
      ? teamsFor(
          names.length,
          names.flatMap((name, seat) => (name ? [seat as Seat] : [])),
        )
      : null,
  );
  // What the room still waits for before the host can start.
  const missing = $derived.by(() => {
    if (view.rules.teams && !canTeamUp(seated.length)) return strings.teams.needEven;
    if (dares && seated.length < darePeople) return strings.dareRule.needThree;
    return seated.length < 2 ? strings.lobby.needTwo : null;
  });

  const qr = $derived(qrPath(roomLink(code)));
  let copied = $state(false);

  function roleOf(seat: Seat) {
    if (bots.includes(seat)) return strings.roomBots.seat;
    if (seat < players) return strings.lobby.ready;
    return dares ? strings.lobby.judge : strings.watch.label;
  }

  const rulesText = $derived(rulesSummary(view.rules));

  async function share() {
    copied = await shareRoom(code);
  }
</script>

<main class="screen lobby">
  <div class="header">
    <button class="icon-button" aria-label={strings.disconnected.leave} onclick={onExit}>
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
        <path
          d="M5 5 L17 17 M17 5 L5 17"
          stroke="currentColor"
          stroke-width="3.5"
          stroke-linecap="round"
        />
      </svg>
    </button>
    <h1 class="sign">{strings.lobby.title}</h1>
    <span class="spacer"></span>
    {@render chat?.()}
  </div>

  <div class="invite">
    <svg
      class="qr"
      viewBox="-2 -2 {qr.size + 4} {qr.size + 4}"
      role="img"
      aria-label={strings.lobby.qr(code)}
      shape-rendering="crispEdges"
    >
      <path d={qr.path} fill="var(--ink)" />
    </svg>
    <div class="code">{code}</div>
    <p>{strings.lobby.scanHint}</p>
  </div>

  {#if canShareRoom()}
    <button class="share" onclick={share}><Icon name="share" /> {strings.lobby.share}</button>
    <p class="copied" aria-live="polite">{copied ? strings.lobby.copied : ''}</p>
  {/if}

  <div class="details">
    <div class={['seats', { many: names.length > 2 }]}>
      {#each names as name, seat (seat)}
        {#if name}
          <div class="seat" in:popIn>
            <div class="name">{name}</div>
            <div>
              {roleOf(seat as Seat)}{teams ? ` · ${strings.teams.name(teams[seat] ?? 0)}` : ''}
            </div>
          </div>
        {:else}
          <div class="seat empty">
            <div class="name">{strings.lobby.emptySeat}</div>
            <div>{seat < players ? strings.lobby.waiting : strings.lobby.judgeWanted}</div>
          </div>
        {/if}
      {/each}
    </div>

    <p class="rules"><strong>{strings.lobby.rulesLabel}</strong> {rulesText}</p>
    {#if hosting}
      <div class="host-links">
        <button class="link" onclick={onEditRules}>
          <Icon name="edit" />
          {strings.lobby.editRules}
        </button>
        <CloseRoom onClose={onCloseRoom} />
      </div>
      <RoomBots level={botLevel} rules={view.rules} onChange={onBots} />
    {/if}
    {#if spectators > 0}
      <p class="rules">{strings.watch.count(spectators)}</p>
    {/if}
    {#if players === 2 && !botLevel}
      <p class="auto-start">
        {dares ? strings.lobby.autoStartJudged : strings.lobby.autoStart}
      </p>
    {:else if hosting}
      <div class="start">
        <button class="button-primary" disabled={missing !== null} onclick={onStart}>
          <Icon name="play" />
          {strings.lobby.start}
        </button>
        {#if missing}<p>{missing}</p>{/if}
      </div>
    {:else}
      <p class="auto-start">{strings.lobby.waitForHost(names[host] ?? '')}</p>
    {/if}
  </div>
</main>

<style>
  .lobby {
    gap: 16px;
    --screen-bg: var(--warung);
    padding: 24px 20px 28px;
  }

  .header {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .spacer {
    flex: 1;
  }

  .invite {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 18px 24px 24px;
    border: var(--edge);
    border-radius: 16px;
    background: var(--cloth);
    color: var(--ink);
    box-shadow: var(--lift);
    text-align: center;
    font-size: 15px;
    line-height: 20px;
  }

  .qr {
    width: min(200px, 50vw);
    aspect-ratio: 1;
  }

  .code {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 48px;
    line-height: 56px;
    letter-spacing: 8px;
  }

  .share {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    height: 56px;
    border: 3px solid var(--ink);
    border-radius: var(--button-radius);
    background: var(--white);
    color: var(--ink);
    box-shadow: 0 4px 0 var(--ink);
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 18px;
  }

  .copied {
    min-height: 20px;
    margin: -8px 0;
    text-align: center;
    font-weight: 600;
    font-size: 15px;
    line-height: 20px;
  }

  /* On a phone the details are part of the screen's own column. */
  .details {
    display: contents;
  }

  .seats {
    display: flex;
    gap: 12px;
  }

  .seats.many {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .start {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: var(--push);
    text-align: center;
    font-size: 15px;
    line-height: 20px;
  }

  .seat {
    flex: 1 1 0;
    min-width: 0;
    padding: 12px 16px;
    border: var(--edge);
    border-radius: 14px;
    background: var(--cloth);
    color: var(--ink);
    box-shadow: var(--lift);
    font-size: 14px;
    line-height: 20px;
  }

  .seat.empty {
    border: 3px dashed var(--on-wall);
    background: transparent;
    color: var(--on-wall);
    box-shadow: none;
  }

  .name {
    overflow: hidden;
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 20px;
    line-height: 26px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Notes pinned to the wall. */
  .rules {
    padding: 10px 14px;
    border: 2px dashed var(--ink);
    border-radius: 10px;
    background: var(--cloth);
    color: var(--ink);
    font-size: 15px;
    line-height: 22px;
  }

  .host-links {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .auto-start {
    margin-top: var(--push);
    text-align: center;
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 18px;
    line-height: 24px;
  }

  /* Wide: the invite and share button on the left; the seats, rules and note on the right,
     centered beside them. */
  @media (min-width: 900px) {
    .lobby {
      --screen-width: 880px;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px 40px;
      padding: 40px 48px;
    }

    .header {
      grid-column: 1 / -1;
    }

    .details {
      display: flex;
      flex-direction: column;
      grid-area: 2 / 2 / 4;
      align-self: center;
      gap: 20px;
    }

    .auto-start {
      margin-top: 0;
      text-align: left;
    }
  }
</style>
