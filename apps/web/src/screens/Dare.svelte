<script lang="ts">
  import { failedCards, jury, refusedCards, type PlayerView, type Seat } from '@siji/engine';
  import type { Snippet } from 'svelte';
  import Card from '../cards/Card.svelte';
  import { lookOf } from '../cards/cards';
  import Character from '../cards/Character.svelte';
  import { cardLabel, cardProps } from '../cards/fromEngine';
  import { secondsLeft } from '../lib/countdown.svelte';
  import { fitHeight } from '../lib/fit';
  import type { GameClient } from '../lib/game-client.svelte';
  import { shoutSiji } from '../lib/sound.svelte';
  import { theme } from '../lib/theme.svelte';
  import { strings } from '../strings';
  import DareCard from './DareCard.svelte';
  import Icon from './Icon.svelte';
  import Menu from './Menu.svelte';

  // A WANI! dare from start to finish, for everyone at the table: the dared player answers, the
  // jury votes, and a success earns a card to drop. On one device the phone lies in the middle
  // while the others judge, so no cards show until the dared player asks for them.
  let {
    view,
    client,
    oneDevice,
    chat,
    onHelp,
    onExit,
  }: {
    view: PlayerView;
    client: GameClient;
    oneDevice: boolean;
    chat?: Snippet;
    onHelp: () => void;
    onExit: () => void;
  } = $props();

  const text = strings.dare;
  const timer = secondsLeft(() => client.deadline);
  // On one device the verdict stays a moment after the turn has passed on.
  const judged = $derived(client.events.find((event) => event.type === 'judged'));
  const phase = $derived(view.dare ? view.phase : 'verdict');
  const target = $derived(view.dare ? view.turn : (judged?.seat ?? view.turn));
  const mine = $derived(target === view.seat);
  const showsChallenge = $derived(phase === 'dared' || phase === 'judging');
  const targetName = $derived(client.nameOf(target));
  const jurors = $derived(jury(view));
  // With two players the one who dares is the whole jury.
  const challenger = $derived(jurors.find((seat) => seat === view.dare?.from));
  const voted = $derived(jurors.filter((seat) => view.dare?.voted[seat]).length);
  const inJury = $derived(jurors.includes(view.seat));
  const canVote = $derived(oneDevice || (inJury && !view.dare?.voted[view.seat]));

  const title = $derived.by(() => {
    if (phase === 'dared') {
      const from = view.dare ? client.nameOf(view.dare.from) : '';
      if (mine) return text.daredYou(from);
      return view.dare?.from === view.seat
        ? text.youDared(targetName)
        : text.dared(from, targetName);
    }
    if (phase === 'judging') return mine && !oneDevice ? text.perform : text.watchThem(targetName);
    if (phase === 'reward' || judged?.success) {
      return mine && !oneDevice ? text.youWon : text.won(targetName);
    }
    return text.failed(targetName);
  });

  const note = $derived.by(() => {
    if (phase === 'dared') return mine ? null : text.waitAnswer(targetName);
    if (phase === 'verdict') return judged?.success ? text.keptLast : text.drew(failedCards);
    if (phase === 'reward') return mine ? null : text.waitDrop(targetName);
    if (challenger !== undefined && (oneDevice || challenger !== view.seat)) {
      return text.challengerJudges(client.nameOf(challenger));
    }
    if (oneDevice) return text.agree;
    if (mine) return text.jurorsWatch;
    if (!inJury) return text.notJuror;
    return canVote ? text.judge : text.voteIn;
  });

  const timeNote = $derived.by(() => {
    if (timer.value === null) return null;
    if (phase === 'dared' && mine) return text.timeToAnswer(timer.value);
    if (phase === 'reward' && mine) return text.timeToDrop(timer.value);
    return text.timeLeft(timer.value);
  });

  // The character plays along: it jumps up at the dare, sways while the jury watches, hops at a
  // success and slumps at a failure.
  const moods = { jump: 'surprised', sway: 'happy', hop: 'happy', slump: 'sleepy' } as const;
  const act = $derived.by((): keyof typeof moods => {
    if (phase === 'dared') return 'jump';
    if (phase === 'judging') return 'sway';
    return phase === 'reward' || judged?.success ? 'hop' : 'slump';
  });

  // The vote buttons take the place of "Wani!", so a second tap there must not cast a vote.
  const voteDelay = 500;
  let judgingSince = 0;
  $effect(() => {
    if (phase === 'judging') judgingSince = Date.now();
  });
  function vote(success: boolean) {
    if (Date.now() - judgingSince >= voteDelay) client.vote(success);
  }

  let showsHand = $state(false);
  const handHidden = $derived(oneDevice && !showsHand);
  let picked = $state<string | null>(null);
  const pickedCard = $derived(view.hand.find((card) => card.id === picked));

  // Whoever is down to one card can still say Siji, or be caught.
  const catchable = $derived(view.catchable as Seat | null);
  function call() {
    shoutSiji();
    client.signal('call');
  }
</script>

<main
  class={['screen fit dare', { waiting: phase === 'verdict' || (phase === 'reward' && !mine) }]}
  style:--screen-bg="var(--card-{view.activeColor})"
  style:color={lookOf(view.activeColor, theme.night).fg}
>
  <header>
    {@render chat?.()}
    <Menu {client} {onHelp} {onExit} />
  </header>
  <div class="hero fit-region" aria-hidden="true" {@attach fitHeight(200)}>
    <div class={act}><Character suit="dare" size={190} mood={moods[act]} /></div>
  </div>
  <div class="heading" role="status">
    <h1>{title}</h1>
    {#if note}<p>{note}</p>{/if}
  </div>
  {#if view.dare && showsChallenge}
    <div class="challenge">
      <DareCard challenge={view.dare.challenge} name={targetName} adult={view.rules.adult} />
    </div>
  {/if}

  {#if phase !== 'verdict'}
    <div class="sheet">
      {#if phase === 'dared' && mine}
        <button class="option brave" onclick={() => client.answerDare(true)}>
          <span class="label"><Icon name="brave" /> {text.accept}</span>
          <span>{text.acceptNote(failedCards)}</span>
        </button>
        <button class="option refuse" onclick={() => client.answerDare(false)}>
          <span class="label"><Icon name="draw" /> {text.refuse}</span>
          <span>{text.refuseNote(refusedCards)}</span>
        </button>
      {:else if phase === 'judging'}
        {#if canVote}
          <div class="votes">
            <button class="option success" onclick={() => vote(true)}>
              <span class="label"><Icon name="check" /> {text.success}</span>
            </button>
            <button class="option fail" onclick={() => vote(false)}>
              <span class="label"><Icon name="close" /> {text.fail}</span>
            </button>
          </div>
        {/if}
        {#if !oneDevice && challenger === undefined}<p class="line">
            {text.votes(voted, jurors.length)}
          </p>{/if}
      {:else if phase === 'reward' && mine}
        {#if handHidden}
          <p class="line">{text.handBack(targetName)}</p>
          <button class="button-primary" onclick={() => (showsHand = true)}>
            <Icon name="eye" />
            {text.showHand}
          </button>
        {:else}
          <p class="line">{text.pick}</p>
          <div class="hand" role="group" aria-label={strings.table.yourHand}>
            {#each view.hand as card (card.id)}
              <button
                class="card"
                aria-label={cardLabel(card)}
                aria-pressed={picked === card.id}
                onclick={() => (picked = card.id)}
              >
                <Card {...cardProps(card)} width={58} />
              </button>
            {/each}
          </div>
          <button
            class="button-primary"
            disabled={!pickedCard}
            onclick={() => pickedCard && client.dropCard(pickedCard.id)}
          >
            {pickedCard ? text.drop(cardLabel(pickedCard)) : text.dropNone}
          </button>
        {/if}
      {/if}
      {#if timeNote}<p class="line">{timeNote}</p>{/if}
      {#if catchable === view.seat}
        <button class="button" onclick={call}><Icon name="call" /> {strings.table.call}</button>
      {:else if catchable !== null && !oneDevice}
        <button
          class="button catch"
          aria-label={strings.table.catchPlayer(client.nameOf(catchable))}
          onclick={() => client.signal('catch')}
        >
          <Icon name="catch" />
          {strings.table.catch}
        </button>
      {/if}
    </div>
  {/if}
</main>

<style>
  .dare {
    gap: 12px;
    padding-top: 16px;
  }

  /* Above the character, which reaches up beside the buttons. */
  header {
    position: relative;
    z-index: 1;
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    padding: 0 20px;
    color: var(--ink);
  }

  .hero {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 64px;
    max-height: 200px;
    margin-top: -28px;
  }

  .hero > div {
    zoom: var(--fit, 1);
  }

  .jump {
    animation: pop 480ms 240ms ease-out;
  }

  .sway {
    transform-origin: 50% 100%;
    animation: sway 1.4s ease-in-out infinite alternate;
  }

  .hop {
    animation: hop 420ms ease-in-out 3;
  }

  .slump {
    rotate: 14deg;
    transform-origin: 50% 100%;
    animation: slump 500ms ease-in;
  }

  @keyframes sway {
    from {
      rotate: -5deg;
    }
    to {
      rotate: 5deg;
    }
  }

  @keyframes hop {
    50% {
      translate: 0 -22px;
    }
  }

  @keyframes slump {
    from {
      rotate: 0deg;
    }
  }

  .heading {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 0 20px;
    text-align: center;
  }

  h1 {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 34px;
    line-height: 38px;
    text-wrap: balance;
  }

  .heading p {
    max-width: 320px;
    font-weight: 600;
    font-size: 17px;
    line-height: 23px;
  }

  .challenge {
    padding: 4px 20px 12px;
  }

  /* Nothing but the news: it sits in the middle. */
  .waiting .heading {
    margin-bottom: auto;
  }

  .waiting .hero {
    margin-top: 80px;
  }

  .sheet {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: var(--push);
    padding: 20px;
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
    font-size: 15px;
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

  .votes {
    display: flex;
    gap: 12px;
  }

  .votes .option {
    flex: 1 1 0;
  }

  .votes .label {
    justify-content: center;
  }

  .brave,
  .success {
    background: var(--kunyit);
    color: var(--ink);
  }

  .refuse,
  .fail {
    background: var(--cloth);
    color: var(--ink);
  }

  .catch {
    background: var(--koral);
    color: var(--ink);
  }

  .line {
    align-self: center;
    padding: 2px 10px;
    border-radius: 8px;
    background: var(--cloth);
    color: var(--ink);
    font-weight: 600;
    font-size: 15px;
    line-height: 21px;
    text-align: center;
  }

  .hand {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
  }

  .card {
    padding: 0;
    border: 0;
    border-radius: 8px;
    background: transparent;
    transition: translate 120ms ease-out;
  }

  .card[aria-pressed='true'] {
    outline: 4px solid var(--ink);
    outline-offset: 1px;
    translate: 0 -4px;
  }

  @media (max-height: 640px) {
    .dare {
      gap: 8px;
      padding-top: 8px;
    }

    h1 {
      font-size: 28px;
      line-height: 32px;
    }

    .sheet {
      gap: 8px;
      padding: 12px 20px;
    }

    .option {
      min-height: 64px;
    }
  }

  @media (min-width: 900px) {
    .hero > div {
      zoom: 0.7;
    }

    .sheet {
      border: 8px solid var(--wood-dark);
      border-radius: 20px;
    }
  }
</style>
