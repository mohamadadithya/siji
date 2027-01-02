<script lang="ts">
  import {
    isCounting,
    isRefusing,
    sameTeam,
    type GameEvent,
    type Seat,
    type SpectatorView,
  } from '@siji/engine';
  import Card from '../cards/Card.svelte';
  import { cardLabel, cardProps } from '../cards/fromEngine';
  import { fullnessOf } from '../lib/dishes';
  import { wealthOf } from '../lib/market';
  import { countPawns } from '../lib/race';
  import { hasHands } from '../lib/rules';
  import { outLabel } from '../lib/table';
  import { strings } from '../strings';
  import Avatar from './Avatar.svelte';
  import type { Snippet } from 'svelte';
  import DareCard from './DareCard.svelte';
  import RollingDie from './RollingDie.svelte';
  import type { Roll } from '../lib/game-client.svelte';
  import Dishes from './Dishes.svelte';
  import MarketWatch from './MarketWatch.svelte';
  import MatchClock from './MatchClock.svelte';
  import Plates from './Plates.svelte';
  import Punishment from './Punishment.svelte';
  import RaceBoard from './RaceBoard.svelte';
  import Ranking from './Ranking.svelte';
  import Shelf from './Shelf.svelte';

  // A spectator's whole room: who is in, the table, whose turn it is, and the result. No hand,
  // no actions; the only way out is to stop watching. Someone who only judges waits here for a dare.
  let {
    view,
    names,
    rolled,
    dice,
    recent,
    events,
    away,
    code,
    matchEnds,
    judging = false,
    chat,
    onExit,
  }: {
    view: SpectatorView;
    names: string[];
    rolled: Roll | null; // Siji-do: the last roll
    dice: [number, number] | null; // Siji Juragan, as is `recent`
    recent: GameEvent[][];
    events: GameEvent[]; // of the latest update
    away: Seat[];
    code: string;
    matchEnds: number | undefined;
    judging?: boolean;
    chat?: Snippet;
    onExit: () => void;
  } = $props();

  const text = strings.watch;
  const refusing = $derived(isRefusing(view.rules));
  // Only Siji has an active color.
  const wall = $derived(
    view.rules.game !== 'siji' ? 'var(--room)' : `var(--wall-${view.activeColor})`,
  );
  const nameOf = (seat: Seat) => names[seat] ?? '';
  // In the lobby every seat shows, empty ones too; in a match only the players.
  const lobby = $derived(view.phase === 'lobby');
  const seats = $derived((lobby ? names : view.handCounts).map((_, index) => index as Seat));
  const players = $derived(
    lobby ? seats : seats.filter((seat) => nameOf(seat) !== '' && seat !== view.judge?.seat),
  );
  const finished = $derived(view.phase === 'roundOver' || view.phase === 'matchOver');
  const showScores = $derived(view.rules.match !== 'one');
  const losers = $derived(
    finished && hasHands(view.rules)
      ? players
          .filter(
            (seat) =>
              !view.out[seat] && !(view.winner !== null && sameTeam(view, view.winner, seat)),
          )
          .map((seat) => ({ seat, cards: view.revealed?.[seat] ?? [] }))
      : [],
  );

  const teamOf = (seat: Seat) => strings.teams.name(view.teams?.[seat] ?? 0);
  const sideOf = (seat: Seat) => (view.teams ? teamOf(seat) : nameOf(seat));

  function holding(seat: Seat) {
    if (view.race) return strings.racing.homeCount(countPawns(view.race, seat).home);
    if (view.market) {
      const { coins, worth } = wealthOf(view.market, seat);
      return `${strings.trading.coins(coins)} · ${strings.trading.worth(worth)}`;
    }
    if (!refusing) return strings.table.cardCount(view.handCounts[seat] ?? 0);
    const tea = strings.refusing.tea(view.tea[seat] ?? 0);
    return `${strings.refusing.full(fullnessOf(view, seat))} · ${tea.replace(' ', '\u00a0')}`;
  }

  const status = $derived.by(() => {
    const winner = view.winner === null ? '' : sideOf(view.winner);
    if (lobby) return text.waiting;
    if (view.phase === 'paused') return text.paused(strings.joinNames(away.map(nameOf)));
    if (view.phase === 'roundOver') return text.roundWinner(winner);
    if (view.phase === 'matchOver') return text.matchWinner(winner);
    if (view.phase === 'dared' && view.dare) {
      return strings.dare.dared(nameOf(view.dare.from), nameOf(view.turn));
    }
    if (view.phase === 'judging') return strings.dare.watchThem(nameOf(view.turn));
    if (view.phase === 'reward') return strings.dare.won(nameOf(view.turn));
    if (view.forced) return strings.refusing.forcedOther(nameOf(view.turn));
    return text.turnOf(nameOf(view.turn));
  });
</script>

<main class="screen watch" style:--screen-bg={wall}>
  <header>
    <div class="label">
      <span>{judging ? text.judge : text.label}</span>
      <span class="code">{code}</span>
    </div>
    {@render chat?.()}
    <button
      class="icon-button"
      aria-label={judging ? strings.disconnected.leave : text.leave}
      onclick={onExit}
    >
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        <path
          d="M4 4 L16 16 M16 4 L4 16"
          stroke="currentColor"
          stroke-width="3.5"
          stroke-linecap="round"
        />
      </svg>
    </button>
  </header>

  <ul class="players">
    {#each players as seat (seat)}
      <li
        class={[
          'player',
          {
            moving: !lobby && !finished && view.turn === seat,
            out: view.out[seat] && !lobby,
            empty: nameOf(seat) === '',
          },
        ]}
      >
        {#if nameOf(seat)}
          <Avatar name={nameOf(seat)} {seat} size={40} />
          <div class="who">
            <span class="name">{nameOf(seat)}</span>
            <span class="detail">
              {#if lobby}
                {strings.lobby.ready}
              {:else if view.out[seat]}
                {outLabel(view, seat)}
              {:else}
                {holding(seat)}{view.teams ? ` · ${teamOf(seat)}` : ''}
              {/if}
            </span>
          </div>
          {#if showScores && !lobby}
            <span class="score" aria-label="{text.scores} {view.scores[seat] ?? 0}">
              {view.scores[seat] ?? 0}
            </span>
          {/if}
        {:else}
          <span class="name">{strings.lobby.emptySeat}</span>
        {/if}
      </li>
    {/each}
  </ul>

  {#if view.race && !lobby}
    <div class="board racing"><RaceBoard race={view.race} {nameOf} /></div>
    <div class="die"><RollingDie {rolled} used={view.race.die === null} /></div>
  {:else if view.market && !lobby}
    <div class="board racing">
      <MarketWatch market={view.market} out={view.out} who={nameOf} {events} {recent} {dice} />
    </div>
  {:else if !lobby}
    <div class={['board', { counting: isCounting(view.rules) || refusing }]}>
      <div class="deck">
        <Card suit="back" width={isCounting(view.rules) || refusing ? 60 : 96} />
        <span>{strings.table.deckLeft(view.drawCount)}</span>
      </div>
      {#if isCounting(view.rules)}
        <Shelf shelf={view.shelf} width={72} />
      {:else if refusing}
        <Plates plates={view.plates} width={88} />
      {:else if view.topCard}
        <div class="top" role="img" aria-label={strings.table.topCard(cardLabel(view.topCard))}>
          <Card {...cardProps(view.topCard)} width={136} />
        </div>
      {/if}
    </div>
  {/if}

  <p class="status" role="status">{status}</p>
  {#if judging}<p class="duty">{text.duty}</p>{/if}
  {#if view.dare}
    <DareCard challenge={view.dare.challenge} name={nameOf(view.turn)} adult={view.rules.adult} />
  {/if}
  {#if !lobby && !finished}
    <div class="match-clock"><MatchClock ends={matchEnds} timeUp={view.timeUp} /></div>
  {/if}

  {#each view.punishments ?? [] as punishment, index (index)}
    <Punishment
      {punishment}
      adult={view.rules.adult}
      who={strings.joinNames(punishment.seats.map(nameOf))}
    />
  {/each}

  {#if view.phase === 'matchOver' && !view.teams && view.revealed}
    <div class="ranking"><Ranking table={view} hands={view.revealed} {names} /></div>
  {/if}

  {#if refusing && !lobby}
    {#each players.filter((seat) => (view.taken[seat] ?? []).length > 0) as seat (seat)}
      <div class="loser">
        <span>{strings.refusing.dishesOf(nameOf(seat))}</span>
        <Dishes cards={view.taken[seat] ?? []} width={44} wrap />
      </div>
    {/each}
  {/if}
  {#each losers as loser (loser.seat)}
    <div class="loser">
      <span>{strings.results.cardsOf(nameOf(loser.seat))}</span>
      <div class="cards">
        {#each loser.cards as card (card.id)}
          <Card {...cardProps(card)} width={48} />
        {/each}
      </div>
    </div>
  {/each}
</main>

<style>
  .watch {
    gap: 20px;
    padding: 24px var(--screen-edge);
    transition: --screen-bg 600ms ease;
  }

  .match-clock,
  .duty {
    margin: 0;
    text-align: center;
  }

  header {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .label {
    margin-right: auto;
    display: flex;
    align-items: baseline;
    gap: 10px;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 26px;
    line-height: 30px;
  }

  .code {
    font-size: 16px;
    letter-spacing: 0.12em;
  }

  .players {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .player {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 64px;
    padding: 10px 12px;
    border: 3px solid color-mix(in srgb, var(--ink) 25%, transparent);
    border-radius: 14px;
    background: var(--cloth);
    color: var(--ink);
  }

  .player.moving {
    border-color: var(--ink);
  }

  .player.out {
    opacity: 0.55;
  }

  .player.empty {
    border: 3px dashed var(--on-wall);
    background: transparent;
    color: var(--on-wall);
  }

  .who {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-width: 0;
    font-size: 14px;
    line-height: 18px;
  }

  .name {
    overflow: hidden;
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 17px;
    line-height: 22px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .score {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 22px;
  }

  /* The same oilcloth as the table, with the deck and the top card. */
  .board {
    display: flex;
    flex: 1 1 auto;
    align-items: center;
    max-height: 420px;
    justify-content: center;
    gap: 32px;
    padding: 28px 16px;
    border-block: 8px solid var(--wood-dark);
    margin-inline: calc(var(--screen-edge) * -1);
    background: var(--taplak);
    color: var(--ink);
  }

  .board.counting {
    gap: 10px;
    padding-inline: 8px;
  }

  .die {
    display: flex;
    justify-content: center;
  }

  .board.racing {
    flex: none;
    height: min(100vw + 32px, 560px);
    max-height: none;
    padding: 14px 8px;
  }

  .deck span {
    padding: 1px 8px;
    border: 2px solid var(--ink);
    border-radius: 6px;
    background: var(--kunyit);
    color: var(--ink);
  }

  .top {
    padding: 5px;
    border-radius: 24px;
    background: var(--white);
    color: var(--ink);
  }

  .deck {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    font-weight: 600;
    font-size: 14px;
  }

  .top {
    rotate: -4deg;
  }

  .status {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 30px;
    line-height: 34px;
  }

  .ranking {
    padding: 12px;
    border: var(--edge);
    border-radius: 14px;
    background: var(--cloth);
    color: var(--ink);
  }

  .loser {
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-weight: 600;
    font-size: 15px;
  }

  .cards {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  @media (min-width: 900px) {
    .watch {
      --screen-width: 720px;
    }
  }
</style>
