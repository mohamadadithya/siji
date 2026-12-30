<script lang="ts">
  import { cardPoints, type PlayerView, type Seat } from '@siji/engine';
  import Card from '../cards/Card.svelte';
  import Character from '../cards/Character.svelte';
  import { cardLabel, cardProps } from '../cards/fromEngine';
  import { Tween } from 'svelte/motion';
  import { MediaQuery } from 'svelte/reactivity';
  import { motion, popIn } from '../lib/motion';
  import { strings } from '../strings';

  let {
    view,
    names,
    onNext,
    onExit,
  }: { view: PlayerView; names: [string, string]; onNext: () => void; onExit: () => void } =
    $props();

  const opponent = $derived<Seat>(view.seat === 0 ? 1 : 0);
  const won = $derived(view.winner === view.seat);
  const winner = $derived(view.winner ?? view.seat);
  // The winner's view gets the opponent's cards in `revealed`; the loser sees their own hand.
  const loserCards = $derived(won ? (view.revealed ?? []) : view.hand);
  const points = $derived(loserCards.reduce((sum, card) => sum + cardPoints(card), 0));
  const seats = $derived<Seat[]>([view.seat, opponent]);

  // The winner's score counts up from where it stood before this round.
  const reduced = new MediaQuery('(prefers-reduced-motion: reduce)');
  const gained = $derived(view.rules.match === 'bestOf3' ? 1 : points);
  // svelte-ignore state_referenced_locally
  const shownScores = seats.map((seat) => {
    const before = seat === winner ? view.scores[seat] - gained : view.scores[seat];
    const tween = new Tween(before, { duration: reduced.current ? 0 : 600, delay: 300 });
    $effect(() => {
      tween.target = view.scores[seat];
    });
    return tween;
  });

  function scoreNote(seat: Seat) {
    if (view.rules.match === 'bestOf3') return strings.results.roundsWon;
    if (seat === winner) return strings.results.roundPoints(points);
    return strings.results.target(view.rules.pointsTarget);
  }
</script>

<main class="screen results">
  <!-- On a win the four characters jump in from the screen edges. -->
  <div class={['decoration', { jump: won }]} aria-hidden="true" style:--win="{motion.win}ms">
    <span style:left="8px" style:top="16px" style:--from-x="-160px">
      <Character suit="koral" size={92} />
    </span>
    <span style:left="300px" style:top="24px" style:rotate="14deg" style:--from-x="160px">
      <Character suit="laut" size={82} />
    </span>
    <span style:left="312px" style:top="196px" style:--from-x="160px">
      <Character suit="plum" size={76} />
    </span>
    <span style:left="-6px" style:top="206px" style:--from-x="-160px">
      <Character suit="kunyit" size={78} />
    </span>
  </div>
  <div class="heading">
    <h1>{won ? strings.results.youWon : strings.results.winner(names[winner])}</h1>
    <p>
      {view.phase === 'matchOver'
        ? strings.results.matchOver
        : strings.results.roundOver(view.round)}
    </p>
  </div>

  <div class="panel">
    {#if view.rules.match !== 'one'}
      <div class="scores">
        {#each seats as seat, index (seat)}
          <div class={['score', { leading: seat === winner }]}>
            <div class="name">{names[seat]}</div>
            <div class="value">{Math.round(shownScores[index]?.current ?? view.scores[seat])}</div>
            <div>{scoreNote(seat)}</div>
          </div>
        {/each}
      </div>
    {/if}
    <div class="name">
      {won ? strings.results.cardsOf(names[opponent]) : strings.results.yourCards}
    </div>
    {#if loserCards.length === 0}
      <p>{strings.results.noCards}</p>
    {:else}
      <div class="cards">
        {#each loserCards as card, index (card.id)}
          <div in:popIn|global={{ delay: 300 + index * 60 }}>
            <Card {...cardProps(card)} width={68} />
          </div>
        {/each}
      </div>
      {#if view.rules.match === 'points'}
        <p>
          {loserCards
            .map((card) => strings.results.cardValue(cardLabel(card), cardPoints(card)))
            .join(', ')}
        </p>
      {/if}
    {/if}
  </div>

  <div class="actions">
    <button class="button-primary" onclick={onNext}>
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
    overflow-x: auto;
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
</style>
