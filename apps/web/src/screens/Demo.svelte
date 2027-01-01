<script lang="ts">
  import { flip } from 'svelte/animate';
  import Card from '../cards/Card.svelte';
  import type { CardFace, CardSuit } from '../cards/cards';
  import type { Rules } from '@siji/engine';
  import { demos, marketDemo, raceDemo } from '../lib/demos';
  import { demoCardIn, demoCardOut, motion, popIn, reduced } from '../lib/motion';
  import { strings } from '../strings';
  import Avatar from './Avatar.svelte';
  import DemoMarket from './DemoMarket.svelte';
  import DemoRace from './DemoRace.svelte';
  import Icon from './Icon.svelte';

  // A short example match that plays by itself like a video, one caption per scene. It is made of
  // the real cards and board, so it stays sharp and needs nothing to download. It plays once.
  let { game }: { game: Rules['game'] } = $props();

  const text = strings.howToPlay.demo;
  const captions = $derived(text.captions[game]);
  let index = $state(0);
  // With reduced motion the reader turns the scenes.
  let playing = $state(!reduced.current);
  const raceScene = $derived(game === 'sijido' ? raceDemo[index] : undefined);
  const marketScene = $derived(game === 'juragan' ? marketDemo[index] : undefined);
  const scene = $derived(game === 'sijido' || game === 'juragan' ? undefined : demos[game][index]);
  const now = $derived(scene ?? raceScene ?? marketScene);
  const last = $derived(index === captions.length - 1);

  // Long enough to see the cards move and then read the caption.
  const readingTime = (caption: string) => 2_000 + caption.length * 45;
  $effect(() => {
    if (!playing) return;
    const timer = setTimeout(
      () => {
        if (last) playing = false;
        else index += 1;
      },
      readingTime(captions[index] ?? ''),
    );
    return () => clearTimeout(timer);
  });

  function toggle() {
    if (last && !playing) index = 0;
    playing = !playing;
  }

  function step(by: number) {
    playing = false;
    index += by;
  }

  const toggleName = $derived.by(() => {
    if (playing) return text.pause;
    return last ? text.again : text.play;
  });
  const toggleIcon = $derived.by(() => {
    if (playing) return 'pause';
    return last ? 'again' : 'play';
  });

  function cardOf(id: string) {
    const [suit, face] = id.split('-');
    return { suit: suit as CardSuit, face: face as CardFace };
  }
  const flipTime = $derived(reduced.current ? 0 : motion.demo);
</script>

{#snippet card(id: string, width: number)}
  <div class={['card', { focus: scene?.focus?.includes(id) }]}>
    <Card {...cardOf(id)} {width} />
  </div>
{/snippet}

{#snippet player(who: 'me' | 'rival')}
  <div class={['player', { active: now?.turn === who }]}>
    <Avatar name={text[who]} seat={who === 'me' ? 0 : 1} size={30} />
    <span>{text[who]}</span>
    {#if scene?.tea}
      {#key scene.tea[who]}
        <span class="tea" in:popIn>{strings.refusing.tea(scene.tea[who])}</span>
      {/key}
    {/if}
    {#if marketScene}
      {const coins = $derived(marketScene.market.coins[who === 'me' ? 0 : 1] ?? 0)}
      {#key coins}<span class="tea" in:popIn>{strings.trading.coins(coins)}</span>{/key}
    {/if}
    {#if now?.shout && now.turn === who}
      <span class="shout" in:popIn>{strings.table.call}</span>
    {/if}
    {#if now?.won && who === 'me'}
      <span class="shout won" in:popIn>{text.won}</span>
    {/if}
  </div>
{/snippet}

<section class="demo" aria-label={text.title}>
  {#if raceScene}
    <div class="stage" aria-hidden="true">
      {#key raceScene.part}<DemoRace scene={raceScene} {player} />{/key}
    </div>
  {:else if marketScene}
    <div class="stage" aria-hidden="true">
      {#key marketScene.part}<DemoMarket scene={marketScene} {player} />{/key}
    </div>
  {:else if scene}
    <!-- The captions say everything the pictures show. -->
    <div class="stage" aria-hidden="true">
      <div class="side">
        {@render player('rival')}
        <div class="cards">
          {#each { length: scene.rivalHand ?? 0 }, back (back)}
            <div class="back" in:popIn><Card suit="back" width={30} /></div>
          {/each}
          {#each scene.rivalCards ?? [] as id (id)}
            <div in:demoCardIn={{ key: id, y: -40 }} out:demoCardOut={{ key: id }}>
              {@render card(id, 34)}
            </div>
          {/each}
        </div>
      </div>

      <div class="table">
        <Card suit="back" width={40} />
        {#each scene.table as { card: id, matched = [], tea } (id)}
          <div
            class="spot"
            animate:flip={{ duration: flipTime }}
            in:demoCardIn={{ key: id, y: -60 }}
            out:demoCardOut={{ key: id }}
          >
            {@render card(id, 58)}
            {#each matched as match (match)}
              <div class="match" in:demoCardIn={{ key: match, y: -60 }}>
                {@render card(match, 38)}
              </div>
            {/each}
            {#if tea !== undefined}
              {#key tea}<span class="tea on-card" in:popIn>{strings.refusing.tea(tea)}</span>{/key}
            {/if}
          </div>
        {/each}
      </div>

      <div class="side mine">
        <div class="cards">
          {#each scene.hand as id (id)}
            <div
              animate:flip={{ duration: flipTime }}
              in:demoCardIn={{ key: id, y: -90 }}
              out:demoCardOut={{ key: id }}
            >
              {@render card(id, 50)}
            </div>
          {/each}
          {#if scene.sum}
            {#key scene.sum}<span class="sum" in:popIn>{scene.sum}</span>{/key}
          {/if}
        </div>
        {@render player('me')}
      </div>
    </div>
  {/if}

  <div class="telling">
    <h2>{text.title}</h2>
    <!-- Every caption takes the room of the longest, so the controls stay in place. -->
    <div class="captions" aria-live={playing ? 'off' : 'polite'}>
      {#each captions as caption, at (at)}
        <p class={{ shown: at === index }}>{caption}</p>
      {/each}
    </div>
    <div class="progress" aria-hidden="true">
      {#each { length: captions.length }, at (at)}<span class={{ done: at <= index }}></span>{/each}
    </div>
    <div class="controls">
      <button
        class="button"
        aria-label={text.previous}
        disabled={index === 0}
        onclick={() => step(-1)}
      >
        <span class="mirrored"><Icon name="next" /></span>
      </button>
      <button class="button toggle" onclick={toggle}>
        <Icon name={toggleIcon} />
        {toggleName}
      </button>
      <button class="button" aria-label={text.next} disabled={last} onclick={() => step(1)}>
        <Icon name="next" />
      </button>
    </div>
  </div>
</section>

<style>
  .demo {
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border: 5px solid var(--wood-dark);
    border-radius: var(--button-radius);
    background: var(--cloth);
    color: var(--ink);
  }

  .stage {
    display: flex;
    flex-direction: column;
  }

  .side {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 66px;
    padding: 6px 12px;
  }

  .mine {
    flex-direction: column;
    align-items: stretch;
    padding-top: 12px;
  }

  .cards {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .mine .cards {
    justify-content: center;
    min-height: 82px;
  }

  .back + .back {
    margin-left: -26px;
  }

  .player {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 40px;
    padding: 2px 10px 2px 4px;
    border: 3px solid transparent;
    border-radius: 22px;
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 17px;
    white-space: nowrap;
  }

  .mine .player {
    align-self: flex-start;
  }

  .active {
    border-color: var(--ink);
    background: var(--white);
  }

  .table {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
    height: 124px;
    border-block: 6px solid var(--wood-dark);
    background: var(--taplak);
  }

  .spot {
    position: relative;
    display: flex;
    align-items: flex-end;
  }

  .match {
    margin: 0 0 -10px -22px;
  }

  .card {
    border-radius: 9px;
    transition: box-shadow 200ms;
  }

  .focus {
    box-shadow:
      0 0 0 3px var(--white),
      0 0 0 6px var(--ink);
  }

  .tea,
  .sum,
  .shout {
    padding: 0 8px;
    border: 2px solid var(--ink);
    border-radius: 10px;
    background: var(--kunyit);
    color: var(--ink);
    font-family: var(--font-body);
    font-weight: 700;
    font-size: 14px;
    line-height: 20px;
    white-space: nowrap;
  }

  .on-card {
    position: absolute;
    right: -10px;
    bottom: -8px;
  }

  .sum {
    background: var(--white);
    font-family: var(--font-heading);
    font-size: 18px;
    line-height: 28px;
  }

  .shout {
    background: var(--koral);
    font-family: var(--font-heading);
    font-size: 19px;
    line-height: 26px;
  }

  .won {
    background: var(--kunyit);
  }

  .telling {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 14px 16px 18px;
    border-top: 3px solid var(--wood-dark);
  }

  h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 22px;
    line-height: 26px;
  }

  .captions {
    display: grid;
  }

  .captions p {
    grid-area: 1 / 1;
    visibility: hidden;
    margin: 0;
    font-size: 18px;
    line-height: 25px;
  }

  .captions .shown {
    visibility: visible;
  }

  .progress {
    display: flex;
    gap: 4px;
  }

  .progress span {
    flex: 1 1 0;
    height: 8px;
    border: 2px solid var(--ink);
    border-radius: 4px;
    background: var(--white);
  }

  .progress .done {
    background: var(--ink);
  }

  .controls {
    display: flex;
    gap: 10px;
  }

  .controls .button {
    flex: 0 0 56px;
    padding: 0;
  }

  .controls .toggle {
    flex: 1 1 0;
    background: var(--kunyit);
    color: var(--ink);
  }

  .mirrored {
    display: flex;
    scale: -1 1;
  }

  @media (min-width: 900px) {
    .demo {
      flex-direction: row;
    }

    .stage {
      flex: 0 0 56%;
    }

    .telling {
      flex: 1 1 0;
      justify-content: center;
      gap: 18px;
      padding: 24px 28px;
      border-top: 0;
      border-left: 3px solid var(--wood-dark);
    }

    .captions p {
      font-size: 21px;
      line-height: 29px;
    }
  }
</style>
