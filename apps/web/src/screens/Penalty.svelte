<script lang="ts">
  import { playableCardIds, type Card as EngineCard, type PlayerView } from '@siji/engine';
  import Card from '../cards/Card.svelte';
  import { lookOf } from '../cards/cards';
  import { cardProps } from '../cards/fromEngine';
  import { secondsLeft } from '../lib/countdown.svelte';
  import type { GameClient } from '../lib/game-client.svelte';
  import { fitHeight } from '../lib/fit';
  import { motion } from '../lib/motion';
  import { theme } from '../lib/theme.svelte';
  import { strings } from '../strings';
  import Icon from './Icon.svelte';

  let {
    view,
    client,
    fromName,
    onWild,
  }: {
    view: PlayerView;
    client: GameClient;
    fromName: string;
    onWild: (cardId: string) => void;
  } = $props();

  const stackAmount = { draw2: 2, wild4: 4 } as const;
  const total = $derived(view.pending?.total ?? 0);
  const color = $derived(strings.colors[view.activeColor]);
  const timer = secondsLeft(() => client.deadline);

  // One button per different card: +4 cards are all the same, +2 cards differ by color.
  const stackable = $derived.by(() => {
    const playable = new Set(playableCardIds(view));
    const cards = view.hand.filter((card) => playable.has(card.id));
    return [...new Map(cards.map((card) => [`${card.face.kind}-${card.color}`, card])).values()];
  });

  const message = $derived.by(() => {
    if (view.pending?.kind === 'draw2') return strings.penalty.gaveDraw(fromName, total);
    if (view.pending?.canChallenge) return strings.penalty.bluffQuestion(fromName, color);
    return strings.penalty.pickedColor(fromName, color);
  });

  function stackLabel(card: EngineCard) {
    if (card.color === null) return '+4';
    return `+2 ${strings.colors[card.color]}`;
  }

  function stack(card: EngineCard) {
    if (card.color === null) onWild(card.id);
    else client.play(card.id);
  }
</script>

<main
  class="screen fit penalty"
  style:--screen-bg="var(--card-{view.activeColor})"
  style:color={lookOf(view.activeColor, theme.night).fg}
  style:--hit="{motion.hit}ms"
>
  <div class="heading">
    <h1>{strings.penalty.title(total)}</h1>
    <p>{message}</p>
  </div>
  {#if view.topCard}
    <div class="card fit-region" {@attach fitHeight(300)}>
      <Card {...cardProps(view.topCard)} width={168} />
    </div>
  {/if}
  <div class="sheet">
    {#if view.pending?.canChallenge}
      <button class="option challenge" onclick={() => client.decide('challenge')}>
        <span class="label"><Icon name="bolt" /> {strings.penalty.challenge}</span>
        <span>{strings.penalty.challengeNote(fromName, total)}</span>
      </button>
    {/if}
    {#each stackable as card (card.id)}
      <button class="option stack" onclick={() => stack(card)}>
        <span class="label"><Icon name="stack" /> {strings.penalty.stack(stackLabel(card))}</span>
        <span>
          {strings.penalty.stackNote(fromName, total + stackAmount[view.pending?.kind ?? 'draw2'])}
        </span>
      </button>
    {/each}
    <button class="option accept" onclick={() => client.decide('accept')}>
      <span class="label"><Icon name="draw" /> {strings.penalty.accept(total)}</span>
      <span>{strings.penalty.acceptNote}</span>
    </button>
    {#if timer.value !== null}
      <p class="timer">{strings.penalty.timeLeft(timer.value, total)}</p>
    {/if}
  </div>
</main>

<style>
  .heading {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 36px 20px 0;
    text-align: center;
  }

  .penalty {
    animation: shake var(--hit) ease-out;
  }

  h1 {
    animation: pop var(--hit) ease-out;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 40px;
    line-height: 44px;
  }

  .heading p {
    max-width: 300px;
    font-size: 17px;
    line-height: 24px;
  }

  .card {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 72px;
  }

  .card > :global(svg) {
    zoom: var(--fit, 1);
    border: 6px solid var(--white);
    border-radius: 32px !important;
    rotate: -6deg;
  }

  .sheet {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 24px 20px;
    border-top: 8px solid var(--wood-dark);
    background: var(--taplak);
    color: var(--ink);
  }

  .option {
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-height: 76px;
    padding: 10px 18px;
    border: var(--edge);
    border-radius: 14px;
    box-shadow: var(--lift);
    text-align: left;
    font-size: 14px;
    line-height: 20px;
  }

  .label {
    display: flex;
    align-items: center;
    gap: 8px;
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 22px;
    line-height: 26px;
  }

  .challenge {
    background: var(--koral);
    color: var(--ink);
  }

  .stack {
    background: var(--kunyit);
    color: var(--ink);
  }

  .accept {
    background: var(--table);
    color: var(--ink);
  }

  .timer {
    font-weight: 600;
    font-size: 14px;
    line-height: 20px;
    text-align: center;
  }

  /* Wide: the sheet floats in the middle instead of resting on the bottom edge. */
  /* A short phone: tighter spacing, so three choices fit with the card above them. */
  @media (max-width: 899px) and (max-height: 640px) {
    .heading {
      padding-top: 24px;
    }

    .sheet {
      gap: 10px;
      padding: 16px 20px;
    }
  }

  @media (min-width: 900px) {
    .sheet {
      margin-top: 24px;
      border: 8px solid var(--wood-dark);
      border-radius: 20px;
    }
  }
</style>
