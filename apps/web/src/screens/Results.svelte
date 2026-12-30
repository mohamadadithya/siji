<script lang="ts">
  import {
    canTeamUp,
    cardPoints,
    rankingOf,
    sameTeam,
    type PlayerView,
    type PunishmentKind,
    type Rules,
    type Seat,
  } from '@siji/engine';
  import type { Snippet } from 'svelte';
  import Card from '../cards/Card.svelte';
  import Character from '../cards/Character.svelte';
  import { cardLabel, cardProps } from '../cards/fromEngine';
  import { Tween } from 'svelte/motion';
  import { MediaQuery } from 'svelte/reactivity';
  import { motion, popIn } from '../lib/motion';
  import { rulesSummary } from '../lib/rules';
  import { teamNames } from '../lib/teams';
  import { strings } from '../strings';
  import Punishment from './Punishment.svelte';
  import Ranking from './Ranking.svelte';
  import ScrollFade from './ScrollFade.svelte';

  let {
    view,
    names,
    chat,
    oneDevice,
    onNext,
    onPunish,
    onSwapCard,
    onExit,
    nextRules = null,
    onEditRules = null,
  }: {
    view: PlayerView;
    names: string[];
    chat?: Snippet;
    oneDevice: boolean; // whoever holds the phone answers for every player
    onNext: () => void;
    onPunish: (index: number, kind: PunishmentKind) => void;
    onSwapCard: (index: number) => void;
    onExit: () => void;
    // In a room after the match: the rules of the next one, which the host may change.
    nextRules?: Rules | null;
    onEditRules?: (() => void) | null;
  } = $props();

  const winner = $derived(view.winner ?? view.seat);
  const won = $derived(sameTeam(view, winner, view.seat));
  const nameOf = (seat: Seat) => names[seat] ?? '';
  // This player first, then the others in seat order; a player who left the room is not listed.
  const seats = $derived(
    view.handCounts
      .map((_, offset) => ((view.seat + offset) % view.handCounts.length) as Seat)
      .filter((seat) => seat === view.seat || nameOf(seat) !== ''),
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
  // Players left, and the next match needs another number of them for its teams.
  const unevenTeams = $derived(
    view.phase === 'matchOver' &&
      view.rules.teams &&
      !canTeamUp(names.filter((name) => name !== '').length),
  );
  const hands = $derived(
    view.handCounts.map((_, seat) =>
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
  const points = $derived(
    losers.flatMap((loser) => loser.cards).reduce((sum, card) => sum + cardPoints(card), 0),
  );
  // The match is over and everyone played alone: the final places take over from the scores.
  const ranked = $derived(view.phase === 'matchOver' && !view.teams);
  const subtitle = $derived.by(() => {
    if (view.phase !== 'matchOver') return strings.results.roundOver(view.round);
    if (won || !ranked) return strings.results.matchOver;
    const own = rankingOf({ ...view, hands }).find(({ seat }) => seat === view.seat);
    return own ? strings.ranking.yours(own.place) : strings.results.matchOver;
  });
  const cardWidth = $derived(losers.length > 1 ? 52 : 68);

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

  function scoreNote(seat: Seat) {
    if (view.rules.match === 'bestOf3') return strings.results.roundsWon;
    if (sameTeam(view, seat, winner)) return strings.results.roundPoints(points);
    return strings.results.target(view.rules.pointsTarget);
  }
</script>

<main class="screen results">
  <!-- On a win the four characters jump in from the screen edges. -->
  <div class={['decoration', { jump: won }]} aria-hidden="true" style:--win="{motion.win}ms">
    <span style:left="8px" style:top="16px" style:--from-x="-160px">
      <Character suit="koral" size={92} />
    </span>
    <span style:right="8px" style:top="24px" style:rotate="14deg" style:--from-x="160px">
      <Character suit="laut" size={82} />
    </span>
    <span style:right="2px" style:top="226px" style:--from-x="160px">
      <Character suit="plum" size={76} />
    </span>
    <span style:left="-6px" style:top="206px" style:--from-x="-160px">
      <Character suit="kunyit" size={78} />
    </span>
  </div>
  <div class="chat-place">{@render chat?.()}</div>
  <div class="heading">
    <h1>{title}</h1>
    <p>{subtitle}</p>
  </div>

  {#each view.punishments ?? [] as punishment, index (index)}
    <Punishment
      {punishment}
      who={strings.joinNames(punishment.seats.map(nameOf))}
      onPick={answersFor(punishment.seats) ? (kind) => onPunish(index, kind) : undefined}
      onSwap={answersFor(punishment.seats) ? () => onSwapCard(index) : undefined}
    />
  {/each}

  <div class="panel">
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
    {#each losers as loser (loser.seat)}
      <div class="loser">
        <div class="name">
          {loser.seat === view.seat
            ? strings.results.yourCards
            : strings.results.cardsOf(nameOf(loser.seat))}
        </div>
        {#if loser.cards.length === 0}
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
          {#if view.rules.match === 'points'}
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
        <button class="link edit" onclick={onEditRules}>{strings.lobby.editRules}</button>
      {/if}
    {/if}
    {#if unevenTeams}<p class="next-rules">{strings.teams.needEven}</p>{/if}
    <button class="button-primary" disabled={unevenTeams} onclick={onNext}>
      {view.phase === 'matchOver' ? strings.results.playAgain : strings.results.nextRound}
    </button>
    <button class="link" onclick={onExit}>{strings.results.quit}</button>
  </div>
</main>

<style>
  .results {
    gap: 20px;
    padding: 108px 20px 28px;
    --screen-bg: var(--kunyit);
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
    top: 28px;
    left: 50%;
    z-index: 2;
    translate: -50% 0;
    --toast-right: -96px;
  }

  .heading {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    text-align: center;
  }

  h1 {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 64px;
    line-height: 60px;
    white-space: pre-line;
  }

  .heading p {
    font-size: 17px;
    line-height: 24px;
  }

  .panel {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 20px;
    border-radius: 32px;
    background: var(--white);
    font-size: 14px;
    line-height: 20px;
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
    border-radius: 22px;
    background: var(--koral-pale);
  }

  .score.leading {
    background: var(--table);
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

  .next-rules {
    margin: 0;
    font-size: 15px;
    line-height: 22px;
  }

  .edit {
    margin: -8px 0 4px;
  }
</style>
