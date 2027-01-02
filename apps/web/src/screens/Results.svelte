<script lang="ts">
  import {
    canTeamUp,
    cardPoints,
    darePeople,
    dishPoints,
    hasDares,
    isRefusing,
    rankingOf,
    sameTeam,
    stepsLeft,
    type Card as EngineCard,
    type PlayerView,
    type PunishmentKind,
    type Rules,
    type Seat,
  } from '@siji/engine';
  import type { Level } from '@siji/bot';
  import type { Snippet } from 'svelte';
  import Card from '../cards/Card.svelte';
  import Character from '../cards/Character.svelte';
  import { cardLabel, cardProps } from '../cards/fromEngine';
  import { Tween } from 'svelte/motion';
  import { MediaQuery } from 'svelte/reactivity';
  import { motion, popIn, stampIn } from '../lib/motion';
  import { rulesSummary } from '../lib/rules';
  import { teamNames } from '../lib/teams';
  import { strings } from '../strings';
  import { fullnessOf } from '../lib/dishes';
  import { wealthOf } from '../lib/market';
  import { countPawns } from '../lib/race';
  import Banner from './Banner.svelte';
  import CloseRoom from './CloseRoom.svelte';
  import Dishes from './Dishes.svelte';
  import Icon from './Icon.svelte';
  import Punishment from './Punishment.svelte';
  import RoomBots from './RoomBots.svelte';
  import Ranking from './Ranking.svelte';
  import ScrollFade from './ScrollFade.svelte';

  let {
    view,
    names,
    chat,
    botLevel,
    oneDevice,
    onNext,
    onPunish,
    onSwapCard,
    onExit,
    nextRules = null,
    onEditRules = null,
    onBots,
    onCloseRoom,
  }: {
    view: PlayerView;
    names: string[];
    chat?: Snippet;
    botLevel?: Level;
    oneDevice: boolean; // whoever holds the phone answers for every player
    onNext: () => void;
    onPunish: (index: number, kind: PunishmentKind) => void;
    onSwapCard: (index: number) => void;
    onExit: () => void;
    // In a room after the match: the rules of the next one, which the host may change.
    nextRules?: Rules | null;
    onEditRules?: (() => void) | null;
    // Next to `onEditRules`, so for the host only.
    onBots: (level: Level | null) => void;
    onCloseRoom: () => void;
  } = $props();

  const winner = $derived(view.winner ?? view.seat);
  const won = $derived(sameTeam(view, winner, view.seat));
  const nameOf = (seat: Seat) => names[seat] ?? '';
  // This player first, then the others in seat order. A player who left the room is not listed,
  // nor is the judge.
  const seats = $derived(
    view.handCounts
      .map((_, offset) => ((view.seat + offset) % view.handCounts.length) as Seat)
      .filter((seat) => seat === view.seat || nameOf(seat) !== '')
      .filter((seat) => seat !== view.judge?.seat),
  );
  // Who a score belongs to: every player, or the first listed player of each team.
  const sides = $derived(
    seats.filter((seat, index) => seats.findIndex((one) => sameTeam(view, one, seat)) === index),
  );
  function sideName(side: Seat) {
    if (!view.teams) return nameOf(side);
    return `${teamName(side)}: ${strings.joinNames(teamNames(view, side, names))}`;
  }
  const teamName = (seat: Seat) => strings.teams.name(view.teams?.[seat] ?? 0);
  const title = $derived.by(() => {
    if (won) return view.teams ? strings.teams.youWon : strings.results.youWon;
    return strings.results.winner(view.teams ? teamName(winner) : nameOf(winner));
  });
  // What the next match lacks: another number of players for its teams, or someone to judge.
  const missing = $derived.by(() => {
    if (view.phase !== 'matchOver') return null;
    const people = names.filter((name) => name !== '').length;
    if (view.rules.teams && !canTeamUp(people)) return strings.teams.needEven;
    const unjudged = !oneDevice && hasDares(view.rules) && people < darePeople;
    return unjudged ? strings.dareRule.needThree : null;
  });
  // Siji Nolak has no hands: everyone shows the cards they took.
  const refusing = $derived(isRefusing(view.rules));
  const hands = $derived(
    refusing
      ? view.taken
      : view.handCounts.map((_, seat) =>
          seat === view.seat ? view.hand : (view.revealed?.[seat] ?? []),
        ),
  );
  // Every player still in the round who did not win shows what they had left: their own hand,
  // or the others' cards from `revealed`.
  const losers = $derived(
    seats
      .filter((seat) => !sameTeam(view, seat, winner) && !view.out[seat])
      .map((seat) => ({
        seat,
        cards: hands[seat] ?? [],
      })),
  );
  // The match time ran out before a hand was empty: the points left decided, so every hand shows.
  const race = $derived(view.race);
  const market = $derived(view.market);
  const timedOut = $derived(
    !refusing && !race && !market && view.timeUp && (hands[winner]?.length ?? 0) > 0,
  );
  const shown = $derived(
    timedOut || refusing || race || market
      ? seats.filter((seat) => !view.out[seat]).map((seat) => ({ seat, cards: hands[seat] ?? [] }))
      : losers,
  );
  const pointsOf = (cards: EngineCard[]) => cards.reduce((sum, card) => sum + cardPoints(card), 0);
  // A team someone left counts per player, so its total would not explain the result.
  const teamPoints = $derived.by(() => {
    const members = sides.map((side) => shown.filter(({ seat }) => sameTeam(view, seat, side)));
    if (!view.teams || new Set(members.map((team) => team.length)).size > 1) return null;
    return sides.map((side, index) =>
      strings.results.teamPoints(
        teamName(side),
        pointsOf((members[index] ?? []).flatMap(({ cards }) => cards)),
      ),
    );
  });
  const points = $derived(pointsOf(losers.flatMap((loser) => loser.cards)));
  // The match is over and everyone played alone: the final places take over from the scores.
  const ranked = $derived(view.phase === 'matchOver' && !view.teams);
  const place = $derived(
    ranked
      ? rankingOf({ ...view, hands }).find(({ seat }) => seat === view.seat)?.place
      : undefined,
  );
  const stamp = $derived(place === undefined ? null : strings.ranking.place(place));
  const subtitle = $derived.by(() => {
    if (view.phase !== 'matchOver') return strings.results.roundOver(view.round);
    if (timedOut && teamPoints) return strings.results.timeUpTeams(teamPoints.join(', '));
    if (timedOut) return strings.results.timeUp;
    if (won || place === undefined) return strings.results.matchOver;
    return strings.ranking.yours(place);
  });
  const cardWidth = $derived(shown.length > 1 ? 52 : 68);

  // The winner's score counts up from where it stood before this round.
  const reduced = new MediaQuery('(prefers-reduced-motion: reduce)');
  const gained = $derived(view.rules.match === 'bestOf3' ? 1 : points);
  // svelte-ignore state_referenced_locally
  const shownScores = sides.map((seat) => {
    const score = view.scores[seat] ?? 0;
    const before = sameTeam(view, seat, winner) ? score - gained : score;
    const tween = new Tween(before, { duration: reduced.current ? 0 : 600, delay: 300 });
    $effect(() => {
      tween.target = view.scores[seat] ?? 0;
    });
    return tween;
  });

  const answersFor = (punished: Seat[]) => oneDevice || punished.includes(view.seat);

  function cardsTitle(seat: Seat) {
    if (race || market) return nameOf(seat);
    if (refusing) return strings.refusing.dishesOf(nameOf(seat));
    return seat === view.seat ? strings.results.yourCards : strings.results.cardsOf(nameOf(seat));
  }

  function scoreNote(seat: Seat) {
    if (view.rules.match === 'bestOf3') return strings.results.roundsWon;
    if (sameTeam(view, seat, winner)) return strings.results.roundPoints(points);
    return strings.results.target(view.rules.pointsTarget);
  }
</script>

<main class="screen results">
  <!-- On a win the four characters jump in from the screen edges. -->
  <div class={['decoration', { jump: won }]} aria-hidden="true" style:--win="{motion.win}ms">
    <span style:left="10px" style:top="6px" style:--from-x="-160px">
      <Character suit="koral" size={72} />
    </span>
    <span style:right="12px" style:top="10px" style:rotate="14deg" style:--from-x="160px">
      <Character suit="laut" size={64} />
    </span>
    <span style:right="84px" style:top="14px" style:--from-x="160px">
      <Character suit="plum" size={62} />
    </span>
    <span style:left="88px" style:top="14px" style:--from-x="-160px">
      <Character suit="kunyit" size={62} />
    </span>
  </div>
  <div class="chat-place">{@render chat?.()}</div>
  <Banner><h1 class="painted">{title}</h1></Banner>

  {#each view.punishments ?? [] as punishment, index (index)}
    <Punishment
      {punishment}
      adult={view.rules.adult}
      who={strings.joinNames(punishment.seats.map(nameOf))}
      onPick={answersFor(punishment.seats) ? (kind) => onPunish(index, kind) : undefined}
      onSwap={answersFor(punishment.seats) ? () => onSwapCard(index) : undefined}
    />
  {/each}

  <div class="panel">
    <div class="nota">
      <div>
        <h2>{strings.results.nota}</h2>
        <p>{subtitle}</p>
        {#if botLevel}<p>{strings.bots.against(botLevel)}</p>{/if}
      </div>
      {#if stamp}<span class="rubber-stamp" in:stampIn|global={{ delay: 750 }}>{stamp}</span>{/if}
    </div>
    {#if ranked}
      <Ranking table={view} {hands} {names} seat={view.seat} />
    {:else if view.rules.match !== 'one'}
      <div class={['scores', { many: sides.length > 2 }]}>
        {#each sides as seat, index (seat)}
          <div class={['score', { leading: sameTeam(view, seat, winner) }]}>
            <div class="name">{sideName(seat)}</div>
            <div class="value">
              {Math.round(shownScores[index]?.current ?? view.scores[seat] ?? 0)}
            </div>
            <div>{scoreNote(seat)}</div>
          </div>
        {/each}
      </div>
    {/if}
    {#each shown as loser (loser.seat)}
      <div class="loser">
        <div class="name">{cardsTitle(loser.seat)}</div>
        {#if race}
          <p>
            {strings.racing.sum(countPawns(race, loser.seat).home, stepsLeft(race, loser.seat))}
          </p>
        {:else if market}
          {const wealth = $derived(wealthOf(market, loser.seat))}
          <p>{strings.trading.sum(wealth.coins, wealth.properties, wealth.worth)}</p>
        {:else if refusing}
          <Dishes cards={loser.cards} width={44} wrap />
          <p>
            {strings.refusing.sum(
              dishPoints(loser.cards),
              view.tea[loser.seat] ?? 0,
              fullnessOf(view, loser.seat),
            )}
          </p>
        {:else if loser.cards.length === 0}
          <p>{strings.results.noCards}</p>
        {:else}
          <ScrollFade>
            <div class="cards">
              {#each loser.cards as card, index (card.id)}
                <div in:popIn|global={{ delay: 300 + index * 60 }}>
                  <Card {...cardProps(card)} width={cardWidth} />
                </div>
              {/each}
            </div>
          </ScrollFade>
          {#if timedOut || view.rules.match === 'points'}
            <p>
              {loser.cards
                .map((card) => strings.results.cardValue(cardLabel(card), cardPoints(card)))
                .join(', ')}
            </p>
          {/if}
        {/if}
      </div>
    {/each}
  </div>

  <div class="actions">
    {#if nextRules}
      <p class="next-rules">
        <strong>{strings.results.nextRules}</strong>
        {rulesSummary(nextRules)}
      </p>
      {#if onEditRules}
        <div class="host-links">
          <button class="link" onclick={onEditRules}>
            <Icon name="edit" />
            {strings.lobby.editRules}
          </button>
          <CloseRoom onClose={onCloseRoom} />
        </div>
        <RoomBots level={botLevel} rules={nextRules} onChange={onBots} />
      {/if}
    {/if}
    {#if missing}<p class="next-rules">{missing}</p>{/if}
    <button class="button-primary" disabled={missing !== null} onclick={onNext}>
      <Icon name={view.phase === 'matchOver' ? 'again' : 'next'} />
      {view.phase === 'matchOver' ? strings.results.playAgain : strings.results.nextRound}
    </button>
    <button class="link" onclick={onExit}><Icon name="exit" /> {strings.results.quit}</button>
  </div>
</main>

<style>
  .results {
    gap: 20px;
    padding: 98px 20px 20px;
    --screen-bg: var(--warung);
  }

  .decoration span {
    position: absolute;
  }

  .jump span {
    --from-y: 120px;
    animation: jump-in calc(var(--win) * 0.6) cubic-bezier(0.34, 1.56, 0.64, 1) backwards;
  }

  .jump span:nth-child(2) {
    animation-delay: calc(var(--win) * 0.13);
  }

  .jump span:nth-child(3) {
    animation-delay: calc(var(--win) * 0.27);
  }

  .jump span:nth-child(4) {
    animation-delay: calc(var(--win) * 0.4);
  }

  /* Between the two characters at the top. */
  .chat-place {
    position: absolute;
    top: 20px;
    left: 50%;
    z-index: 2;
    translate: -50% 0;
    --toast-right: -96px;
  }

  h1 {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 54px;
    line-height: 50px;
    letter-spacing: 1px;
    white-space: pre-line;
  }

  .panel {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 18px 20px 34px;
    border-radius: 6px 6px 0 0;
    background: var(--cloth);
    color: var(--ink);
    font-size: 14px;
    line-height: 20px;
    /* A bill torn off the pad: a zigzag along the bottom. */
    animation: print 700ms ease-out;
    mask: conic-gradient(from -45deg at bottom, transparent, #000 1deg 89deg, transparent 90deg)
      50% / 24px 100%;
  }

  /* The bill comes out of the printer line by line. */
  @keyframes print {
    from {
      clip-path: inset(0 0 100%);
      translate: 0 -14px;
    }
    to {
      clip-path: inset(0);
    }
  }

  .nota {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-bottom: 14px;
    border-bottom: 2px dashed var(--ink-muted);
    font-size: 15px;
  }

  h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 24px;
    line-height: 28px;
  }

  .rubber-stamp {
    flex: none;
    padding: 2px 12px;
    border: 3px solid var(--terpal);
    border-radius: 8px;
    color: var(--terpal);
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 24px;
    line-height: 30px;
    rotate: -8deg;
  }

  .scores {
    display: flex;
    gap: 12px;
  }

  .scores.many {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .loser {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .score {
    flex: 1 1 0;
    padding: 14px 16px;
    border: 2px solid var(--ink);
    border-radius: 12px;
    background: var(--koral-pale);
  }

  .score.leading {
    background: var(--table);
    color: var(--ink);
  }

  .name {
    font-weight: 600;
    font-size: 15px;
    line-height: 20px;
  }

  .value {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 44px;
    line-height: 48px;
  }

  .cards {
    display: flex;
    gap: 8px;
  }

  .cards > :global(svg) {
    flex: none;
  }

  .actions {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: var(--push);
  }

  .link {
    align-self: center;
  }

  .host-links {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
  }

  .next-rules {
    margin: 0;
    font-weight: 500;
    font-size: 15px;
    line-height: 22px;
  }
</style>
