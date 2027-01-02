<script lang="ts">
  import { sameTeam, type PlayerView, type Seat } from '@siji/engine';
  import type { Snippet } from 'svelte';
  import { fade } from 'svelte/transition';
  import { flash } from '../lib/flash.svelte';
  import type { GameClient } from '../lib/game-client.svelte';
  import { motion, popIn } from '../lib/motion';
  import { holdsLast, opponentsOf, outLabel, wide } from '../lib/table';
  import { strings } from '../strings';
  import Avatar from './Avatar.svelte';
  import CoinChange from './CoinChange.svelte';
  import Icon from './Icon.svelte';
  import Menu from './Menu.svelte';

  // The outside of a table: the other players, the menu, and what is below the middle.
  let {
    view,
    client,
    color,
    chat,
    onHelp,
    onExit,
    onLedger,
    detail,
    everyone = false,
    beside = false,
    children,
    bottom,
    element = $bindable(),
  }: {
    view: PlayerView;
    client: GameClient;
    color: string; // of the walls
    chat?: Snippet;
    onHelp: () => void;
    onExit: () => void;
    onLedger?: () => void;
    // What to say about a player instead of how many cards they hold; `short` is for a crowd.
    // `change`: coins that came or went just now.
    detail?: (seat: Seat) => {
      short: string;
      label: string;
      extra: string;
      shortExtra?: string; // in place of `extra`, for a crowd
      shout?: boolean;
      change?: number;
    };
    // One device in the middle of the table: every player shows, always in the same place.
    everyone?: boolean;
    beside?: boolean; // on a laptop the middle takes the whole height, next to the rest
    children: Snippet;
    bottom: Snippet;
    element?: HTMLElement;
  } = $props();

  const opponents = $derived(opponentsOf(view, (seat) => client.nameOf(seat)));
  const others = $derived(
    everyone ? [view.seat, ...opponents].sort((one, other) => one - other) : opponents,
  );
  // With one opponent the table shows their held cards; with more, a row of players.
  const many = $derived(others.length > 1);
  // More than three others are drawn smaller on a phone, and more than four take two rows.
  const crowd = $derived(others.length > 3 && !wide.current);
  const crowdColumns = $derived(others.length > 4 ? Math.ceil(others.length / 2) : 4);
  // The chat button next to the menu leaves four others less room.
  const packed = $derived(crowdColumns > 4 || (chat !== undefined && others.length === 4));
  const opponent = $derived(others[0] ?? view.seat);
  const opponentName = $derived(client.nameOf(opponent));
  const calledBy = $derived(client.events.find((event) => event.type === 'called')?.seat);
  // Another player's "Siji!" is a speech bubble right under their avatar.
  const bubble = flash(
    () => view.rev,
    () => (calledBy === undefined || calledBy === view.seat ? null : calledBy),
    motion.notice,
  );
  // It may not run off the table, but its tail keeps pointing at the avatar.
  const tailGap = 11;
  function hangFromAvatar(node: HTMLElement) {
    const player = node.parentElement;
    const avatar = player?.querySelector<HTMLElement>('.avatar');
    if (!player || !avatar || !element) return;
    const middle = avatar.offsetLeft + avatar.offsetWidth / 2;
    const start = element.getBoundingClientRect().left - player.getBoundingClientRect().left;
    const left = Math.min(
      Math.max(middle - node.offsetWidth / 2, start + 4),
      start + element.clientWidth - node.offsetWidth - 4,
    );
    node.style.left = `${left}px`;
    node.style.top = `${avatar.offsetTop + avatar.offsetHeight + tailGap}px`;
    node.style.setProperty('--tail', `${middle - left}px`);
  }
  const countLabel = (seat: Seat) =>
    view.out[seat]
      ? outLabel(view, seat)
      : (detail?.(seat).label ?? strings.table.cardCount(view.handCounts[seat] ?? 0));
  const countNumber = (seat: Seat) =>
    view.out[seat] ? '–' : (detail?.(seat).short ?? view.handCounts[seat]);
  const isMate = (seat: Seat) => seat !== view.seat && sameTeam(view, seat, view.seat);
</script>

{#snippet speech(seat: Seat)}
  {#if bubble.current?.value === seat}
    {#key bubble.current.rev}
      <span
        class="speech"
        aria-hidden="true"
        {@attach hangFromAvatar}
        in:popIn
        out:fade={{ duration: 150 }}
      >
        {strings.table.call}
      </span>
    {/key}
  {/if}
{/snippet}

<!-- This player still has the "Siji!" of a game where it is used up. -->
{#snippet shout(seat: Seat)}
  {#if detail?.(seat).shout}
    <span class="has-shout">
      <Icon name="call" /><span class="visually-hidden">{strings.trading.canShout}</span>
    </span>
  {/if}
{/snippet}

<main
  class={['screen fit table', { shake: client.cues.includes('hit'), beside }]}
  style:--screen-bg={color}
  style:--hit="{motion.hit}ms"
  style:--flip="{motion.flip}ms"
  bind:this={element}
>
  <header>
    {#if many}
      <ul
        class={['players', { reversed: view.direction === -1, crowd, packed }]}
        style:--columns={crowdColumns}
        aria-label={everyone
          ? strings.table.everyone
          : strings.table.players(strings.table.directions[view.direction])}
      >
        {#each others as seat (seat)}
          <li
            class={[
              'player',
              { moving: view.turn === seat, last: holdsLast(view, seat), out: view.out[seat] },
            ]}
            data-seat={seat}
          >
            <Avatar name={client.nameOf(seat)} {seat} size={crowd ? 28 : 40} />
            <span class={['player-name', { pulse: calledBy === seat, mate: isMate(seat) }]}>
              {client.nameOf(seat)}
              {#if isMate(seat)}
                <span class="visually-hidden">({strings.teams.mate})</span>
              {/if}
            </span>
            {#if crowd}
              <span class="player-count" role="img" aria-label={countLabel(seat)}>
                {countNumber(seat)}
              </span>
            {:else}
              <span class="player-count">{countLabel(seat)}</span>
            {/if}
            {#if detail && !view.out[seat]}
              <span class="extra">{detail(seat).shortExtra ?? detail(seat).extra}</span>
              {@render shout(seat)}
              <span class="change"><CoinChange amount={detail(seat).change} /></span>
            {/if}
            {@render speech(seat)}
          </li>
        {/each}
      </ul>
    {:else}
      <div class="seat" data-seat={opponent}>
        <Avatar name={opponentName} seat={opponent} size={wide.current ? 56 : 48} />
        {@render speech(opponent)}
        <span class="change"><CoinChange amount={detail?.(opponent).change} /></span>
      </div>
      <div class="opponent">
        <div class={['name', { pulse: calledBy === opponent, last: holdsLast(view, opponent) }]}>
          {opponentName}
        </div>
        <div>
          {countLabel(opponent)}{detail ? ` · ${detail(opponent).extra}` : ''}{@render shout(
            opponent,
          )}
        </div>
      </div>
    {/if}
    <div class={['tools', { stacked: crowd && others.length > 4 }]}>
      <Menu {client} {onHelp} {onExit} {onLedger} />
      {@render chat?.()}
    </div>
  </header>

  {@render children()}

  <div class="bottom">
    {@render bottom()}
  </div>
</main>

<style>
  /* The table takes a tint of the active color and fades to the next one. */
  .table {
    padding: 24px 0;
    transition: --screen-bg 600ms ease;
  }

  .shake {
    animation: shake var(--hit) ease-out;
  }

  header {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 0 20px;
  }

  .tools {
    display: flex;
    flex: none;
    gap: 8px;
  }

  /* Beside two rows of players. */
  .tools.stacked {
    flex-direction: column;
    gap: 6px;
  }

  /* Three players or more: the others in a row, in seat order, with arrows for the turn order. */
  .players {
    display: flex;
    flex: 1 1 auto;
    min-width: 0;
    gap: 18px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .player {
    position: relative;
    display: flex;
    flex: 0 1 140px;
    flex-direction: column;
    align-items: center;
    min-width: 0;
    padding: 6px 4px;
    border: 3px solid transparent;
    border-radius: 20px;
    font-size: 13px;
    line-height: 17px;
    text-align: center;
  }

  /* An arrow between neighbours points the way the turn goes. */
  .player + .player::before {
    position: absolute;
    left: -17px;
    top: 18px;
    content: '›';
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 22px;
  }

  .reversed .player + .player::before {
    content: '‹';
  }

  .player.moving {
    border-color: var(--ink);
    background: var(--white);
    color: var(--ink);
    animation: your-go 320ms cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  .player.out {
    opacity: 0.55;
  }

  .player-name {
    max-width: 100%;
    margin-top: 4px;
    overflow: hidden;
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 16px;
    line-height: 20px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Someone on this player's team. */
  .player-name.mate {
    padding: 0 6px;
    border-radius: 8px;
    background: var(--ink);
    color: var(--white);
  }

  .player.last .player-count {
    padding: 0 8px;
    border-radius: 10px;
    background: var(--koral);
    color: var(--ink);
  }

  /* Each player is an initial and a small card with the number of cards, over the name. */
  .players.crowd {
    display: grid;
    grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
    gap: 4px 12px;
  }

  .crowd .player {
    display: grid;
    grid-template-columns: repeat(2, auto);
    justify-content: center;
    gap: 0 4px;
    padding: 2px;
    border-radius: 14px;
  }

  .crowd .player + .player::before {
    left: -13px;
    top: 4px;
  }

  .crowd .player-name {
    grid-row: 2;
    grid-column: 1 / -1;
    margin-top: 2px;
    font-size: 14px;
    line-height: 16px;
  }

  .crowd .player > :global(.avatar) {
    justify-self: end;
  }

  .crowd .player-count {
    place-self: center start;
    min-width: 20px;
    padding: 3px 0;
    border: 2px solid var(--ink);
    border-radius: 5px;
    background: var(--white);
    color: var(--ink);
    font-weight: 700;
    font-size: 14px;
  }

  .crowd .extra {
    grid-column: 1 / -1;
    font-size: 14px;
    line-height: 16px;
  }

  /* No height for it; the list of everyone's cards still has it. */
  @media (max-height: 699px) {
    .crowd .extra {
      display: none;
    }
  }

  .crowd .player.last .player-count {
    padding: 3px 0;
    border-radius: 5px;
    background: var(--koral);
    color: var(--ink);
  }

  /* Little room for each player, as with five to a row: the card laps over the initial. */
  .players.crowd.packed {
    column-gap: 8px;
  }

  .crowd.packed .player {
    gap: 0;
    padding-inline: 0;
    border-width: 2px;
  }

  .crowd.packed .player + .player::before {
    left: -10px;
    font-size: 18px;
  }

  .crowd.packed .player-count {
    margin-left: -6px;
  }

  @media (max-height: 599px) {
    .players.crowd {
      row-gap: 2px;
    }

    .crowd .player {
      padding: 0 2px;
    }

    .crowd .player-name {
      margin-top: 0;
    }
  }

  .extra {
    white-space: nowrap;
  }

  .has-shout {
    display: inline-block;
    margin-left: 4px;
    vertical-align: -3px;
  }

  /* In a row of players it sits beside the initial, so it takes no line of its own. */
  .player .has-shout {
    position: absolute;
    top: 2px;
    right: 6px;
    margin: 0;
  }

  .has-shout :global(svg) {
    width: 16px;
    height: 16px;
  }

  /* Over the top of the avatar, which stays in place. */
  .change {
    position: absolute;
    top: -4px;
    left: 0;
    z-index: 2;
  }

  .speech {
    white-space: nowrap;
  }

  .speech::after {
    top: -9px;
    left: calc(var(--tail) - 10px);
    border-width: 3px 0 0 3px;
  }

  .seat {
    position: relative;
    display: flex;
  }

  .opponent {
    flex: 1 1 auto;
    font-size: 14px;
    line-height: 20px;
  }

  .name {
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 20px;
    line-height: 24px;
    transform-origin: left center;
  }

  .pulse {
    animation: pop var(--hit) ease-out;
  }

  /* The opponent holds their last card. */
  .name.last {
    display: inline-block;
    padding: 0 10px;
    border-radius: 12px;
    background: var(--koral);
    color: var(--ink);
  }

  .bottom {
    display: flex;
    flex-direction: column;
  }

  @keyframes your-go {
    from {
      scale: 0.8;
    }
  }

  /* A phone's browser toolbars leave less than the 844 px design height: the spacing tightens,
     and the board in the middle shrinks with the height left (fitHeight), so the hand and its
     buttons fit without scrolling. The hand keeps its size, so every card still shows 44 px. */
  @media (max-width: 899px) and (max-height: 800px), (max-height: 599px) {
    .table {
      padding: 12px 0;
    }
  }

  @media (max-height: 599px) {
    .table {
      padding: 4px 0 8px;
    }
  }

  /* Laptop: the same table, wider. Status, hand and buttons share the bottom row. */
  @media (min-width: 900px) and (min-height: 600px) {
    .table {
      min-height: 100dvh;
      max-width: none;
      padding: 32px 40px;
    }

    header {
      padding: 0;
    }

    .opponent {
      font-size: 16px;
      line-height: 22px;
    }

    .name {
      font-size: 24px;
      line-height: 28px;
    }

    .tools :global(.icon-button) {
      width: 56px;
      height: 56px;
      border-radius: 18px;
    }

    .bottom {
      flex-direction: row;
      align-items: flex-end;
      gap: 24px;
    }

    .beside {
      display: grid;
      grid-template: auto 1fr / minmax(0, 1fr) 420px;
      gap: 24px 40px;
      height: 100dvh;
      padding-block: 24px;
    }

    .beside > :global(.center) {
      grid-area: 1 / 1 / -1 / 2;
      height: 100%;
    }

    .beside .bottom {
      flex-direction: column;
      align-items: stretch;
      justify-content: center;
    }

    .beside .bottom > :global(.status) {
      flex: none;
      align-self: stretch;
    }
  }
</style>
