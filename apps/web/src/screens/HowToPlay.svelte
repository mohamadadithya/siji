<script lang="ts">
  import {
    cellKind,
    groupOf,
    propertyAt,
    effectOf,
    failedCards,
    refusedCards,
    type Plate,
    type Rules,
  } from '@siji/engine';
  import Card from '../cards/Card.svelte';
  import CellPicture from '../cards/CellPicture.svelte';
  import type { CardFace, CardSuit } from '../cards/cards';
  import { signed } from '../lib/dishes';
  import { cellName } from '../lib/market';
  import { wide } from '../lib/table';
  import { strings } from '../strings';
  import Demo from './Demo.svelte';
  import Die from './Die.svelte';
  import GamePicker from './GamePicker.svelte';
  import Icon from './Icon.svelte';
  import Building from './Building.svelte';
  import Pawn from './Pawn.svelte';
  import Plates from './Plates.svelte';

  // Opened from home with both buttons and a choice between the games, or from a match with only
  // the back button and the guide of its game.
  let {
    game,
    onBack,
    onTryLocal,
    onCreateRoom,
  }: {
    game?: Rules['game'];
    onBack: () => void;
    onTryLocal?: () => void;
    onCreateRoom?: () => void;
  } = $props();

  let chosen = $state<Rules['game']>('siji');
  const shown = $derived(game ?? chosen);
  const counting = $derived(shown === 'ngitung');
  const refusing = $derived(shown === 'nolak');
  const racing = $derived(shown === 'sijido');
  const trading = $derived(shown === 'juragan');

  const text = strings.howToPlay;
  const examples: { suit: CardSuit; face: CardFace; label: string; allowed: boolean }[] = [
    { suit: 'laut', face: '3', label: text.match.examples.color, allowed: true },
    { suit: 'koral', face: '7', label: text.match.examples.number, allowed: true },
    { suit: 'wild', face: 'wild', label: text.match.examples.wild, allowed: true },
    { suit: 'plum', face: '4', label: text.match.examples.none, allowed: false },
  ];
  const countingText = text.counting;
  const refusingText = text.refusing;
  const racingText = text.racing;
  const tradingText = text.trading;
  // One of every kind of cell nobody can buy, and one of each other kind.
  const places = [28, 13, 0, 22, 10, 3, 30, 16, 24, 8];
  function placeNote(cell: number) {
    const kind = cellKind(cell);
    if (kind !== 'property') return strings.trading.cells[kind].note;
    const isUtility = groupOf(propertyAt(cell)) === 'utility';
    return isUtility ? tradingText.other.utility : tradingText.other.transport;
  }
  const examplePlates: Plate[] = [
    { card: { id: 'cheap', color: 'plum', face: { kind: 'number', value: 3 } }, tea: 4 },
    { card: { id: 'dear', color: 'koral', face: { kind: 'number', value: 9 } }, tea: 1 },
  ];
  const hands = $derived(!refusing && !racing && !trading);
  const intros = {
    siji: text.intro,
    ngitung: countingText.intro,
    nolak: refusingText.intro,
    sijido: racingText.intro,
    juragan: tradingText.intro,
  };
  const sums: { cards: { suit: CardSuit; face: CardFace }[]; label: string; allowed: boolean }[] = [
    {
      cards: [{ suit: 'kunyit', face: '7' }],
      label: countingText.match.examples.same,
      allowed: true,
    },
    {
      cards: [
        { suit: 'plum', face: '4' },
        { suit: 'koral', face: '3' },
      ],
      label: countingText.match.examples.sum,
      allowed: true,
    },
    {
      cards: [
        { suit: 'koral', face: '5' },
        { suit: 'plum', face: '4' },
      ],
      label: countingText.match.examples.none,
      allowed: false,
    },
  ];
  const specials = [
    { suit: 'wild', face: 'two', ...countingText.special.two },
    { suit: 'laut', face: 'any', ...countingText.special.any },
  ] as const;
  const bonuses = [countingText.special.one, countingText.special.pair];
  const [s0, s1, s2, s3, s4] = countingText.match.text;
  // Side by side, the example cards shrink together on a narrow phone.
  const exampleGap = 14;
  let examplesWidth = $state(0);
  const exampleWidth = $derived(
    Math.max(
      0,
      Math.min(68, (examplesWidth - exampleGap * (examples.length - 1)) / examples.length),
    ),
  );
  // Five cards in three groups.
  const sumWidth = $derived(Math.max(0, Math.min(60, (examplesWidth - 2 * 14 - 2 * 4) / 5)));
  const actionCards = [
    { suit: 'laut', face: 'skip', ...text.actions.skip },
    { suit: 'plum', face: 'reverse', ...text.actions.reverse },
    { suit: 'koral', face: 'draw2', ...text.actions.draw2 },
    { suit: 'wild', face: 'wild', ...text.actions.wild },
    { suit: 'wild', face: 'wild4', ...text.actions.wild4 },
  ] as const;
  const allRules = [
    { name: strings.houseRules.stack.name, note: text.houseRules.stack },
    { name: strings.houseRules.challenge.name, note: text.houseRules.challenge },
    { name: strings.houseRules.drawUntil.name, note: text.houseRules.drawUntil },
    { name: strings.houseRules.punishment.name, note: text.houseRules.punishment },
    { name: strings.dareRule.title, note: text.houseRules.dare(refusedCards, failedCards) },
    { name: strings.adult.name, note: text.houseRules.adult },
    { name: strings.houseRules.teams.name, note: text.houseRules.teams },
    { name: strings.houseRules.wild4OnDraw2.name, note: text.houseRules.wild4OnDraw2 },
    { name: strings.houseRules.sevenZero.name, note: text.houseRules.sevenZero },
    { name: strings.setup.turnTimer, note: text.houseRules.timer },
    { name: strings.setup.duration, note: text.houseRules.duration },
  ];
  const countingRules = [
    { name: strings.houseRules.punishment.name, note: text.houseRules.punishment },
    { name: strings.houseRules.teams.name, note: text.houseRules.teams },
    { name: strings.setup.turnTimer, note: text.houseRules.timer },
    { name: strings.setup.duration, note: countingText.duration },
  ];
  // Also the ones of Siji-do and Siji Juragan.
  const refusingRules = [
    { name: strings.houseRules.punishment.name, note: text.houseRules.punishment },
    { name: strings.setup.turnTimer, note: text.houseRules.timer },
  ];
  const rulesOf = {
    siji: allRules,
    ngitung: countingRules,
    nolak: refusingRules,
    sijido: refusingRules,
    juragan: refusingRules,
  };
  const houseRules = $derived(rulesOf[shown]);
  const [m0, m1, m2, m3, m4] = text.match.text;
  const [c0, c1, c2] = text.call.caught;
</script>

<main class="screen guide">
  <div class="header">
    <button class="icon-button" aria-label={strings.back} onclick={onBack}>
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
        <path
          d="M14 4 L7 11 L14 18"
          fill="none"
          stroke="currentColor"
          stroke-width="3.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </button>
    <h1 class="sign">{text.title}</h1>
  </div>
  <div class="opening">
    {#if game === undefined}
      <div role="group" aria-label={strings.games.title}>
        <GamePicker game={chosen} onPick={(one) => (chosen = one)} />
      </div>
    {/if}
    <p class="intro">{intros[shown]}</p>
  </div>

  {#key shown}<Demo game={shown} />{/key}

  <!-- Two columns on a wide screen, read one after the other. -->
  <div class="steps">
    <div class="column">
      {#if racing}
        <section>
          <h2>{racingText.roll.title}</h2>
          <div class="row top">
            <Die value={6} size={56} />
            <p>{racingText.roll.text}</p>
          </div>
        </section>
        <section>
          <h2>{racingText.kick.title}</h2>
          <div class="row top">
            <Pawn seat={1} size={84} mood="surprised" />
            <p>{racingText.kick.text}</p>
          </div>
        </section>
      {:else if trading}
        <section>
          <h2>{tradingText.buy.title}</h2>
          <div class="row top">
            <CellPicture cell={5} size={64} />
            <p>{tradingText.buy.text}</p>
          </div>
        </section>
        <section>
          <h2>{tradingText.rent.title}</h2>
          <p>{tradingText.rent.text}</p>
          <div class="row">
            {#each [1, 2, 3] as level (level)}<Building
                property={15}
                {level}
                seat={0}
                size={64}
              />{/each}
          </div>
        </section>
        <section class="call">
          <h2>{tradingText.shout.title}</h2>
          <p>{tradingText.shout.text}</p>
          {@render callButton()}
        </section>
      {:else if refusing}
        <section>
          <h2>{refusingText.choose.title}</h2>
          <p>{refusingText.choose.text}</p>
          <Plates plates={examplePlates} width={72}>
            {#snippet below(plate: Plate)}
              <span class="effect">{strings.refusing.full(signed(effectOf([], plate)))}</span>
            {/snippet}
          </Plates>
        </section>
        <section>
          <h2>{refusingText.count.title}</h2>
          <p>{refusingText.count.text}</p>
          <div class="row">
            {#each ['4', '5', '6'] as const as face (face)}
              <Card suit="laut" {face} width={60} />
            {/each}
          </div>
        </section>
      {:else if counting}
        <section>
          <h2>{countingText.match.title}</h2>
          <p>{s0}<strong>{s1}</strong>{s2}<strong>{s3}</strong>{s4}</p>
          <div class="on-table">
            <div class="framed"><Card suit="laut" face="7" width={72} /></div>
            <div>{countingText.match.onShelf}<br />{strings.colors.laut} 7</div>
          </div>
          <ul class="examples" style:gap="14px" bind:clientWidth={examplesWidth}>
            {#each sums as sum (sum.label)}
              <li style:flex-grow={sum.cards.length}>
                <div class="pair">
                  {#each sum.cards as card (card.face)}
                    <Card suit={card.suit} face={card.face} width={sumWidth} />
                  {/each}
                </div>
                {@render mark(sum.allowed)}
                <span>{sum.label}</span>
              </li>
            {/each}
          </ul>
          <p>{countingText.match.more}</p>
        </section>

        <section>
          <h2>{countingText.draw.title}</h2>
          <div class="row">
            <Card suit="back" width={68} />
            <p>{countingText.draw.text}</p>
          </div>
        </section>
      {:else}
        <section>
          <h2>{text.match.title}</h2>
          <p>{m0}<strong>{m1}</strong>{m2}<strong>{m3}</strong>{m4}</p>
          <div class="on-table">
            <div class="framed"><Card suit="laut" face="7" width={72} /></div>
            <div>{text.match.onTable}<br />{strings.colors.laut} 7</div>
          </div>
          <ul class="examples" style:gap="{exampleGap}px" bind:clientWidth={examplesWidth}>
            {#each examples as example (example.label)}
              <li>
                <Card suit={example.suit} face={example.face} width={exampleWidth} />
                {@render mark(example.allowed)}
                <span>{example.label}</span>
              </li>
            {/each}
          </ul>
        </section>

        <section>
          <h2>{text.draw.title}</h2>
          <div class="row">
            <Card suit="back" width={68} />
            <p>{text.draw.text}</p>
          </div>
        </section>
      {/if}
    </div>
    <div class="column">
      {#if racing}
        <section class="call">
          <h2>{racingText.shout.title}</h2>
          <p>{racingText.shout.text}</p>
          {@render callButton()}
        </section>
        {@render rule(racingText.finish)}
      {:else if trading}
        <section>
          <h2>{tradingText.places}</h2>
          {#each places as cell (cell)}
            <div class="row">
              <CellPicture {cell} size={48} />
              <div>
                <h3>{cellName(cell)}</h3>
                <p class="note">{placeNote(cell)}</p>
              </div>
            </div>
          {/each}
        </section>
        {@render rule(tradingText.swap)}
        <section>
          <h2>{tradingText.bank.title}</h2>
          <p>{tradingText.bank.loan}</p>
          <p>{tradingText.bank.pawn}</p>
          <p>{tradingText.bank.broke}</p>
        </section>
        {@render rule(tradingText.finish)}
      {:else if refusing}
        <section class="call">
          <h2>{refusingText.shout.title}</h2>
          <p>{refusingText.shout.text}</p>
          {@render callButton()}
        </section>
        {@render rule(refusingText.finish)}
      {:else if counting}
        <section>
          <h2>{countingText.special.title}</h2>
          {#each specials as special (special.name)}
            <div class="row">
              <Card suit={special.suit} face={special.face} width={56} />
              <div>
                <h3>{special.name}</h3>
                <p class="note">{special.note}</p>
              </div>
            </div>
          {/each}
          {#each bonuses as bonus (bonus.name)}
            <div>
              <h3>{bonus.name}</h3>
              <p class="note">{bonus.note}</p>
            </div>
          {/each}
        </section>
      {:else}
        <section>
          <h2>{text.actions.title}</h2>
          {#each actionCards as action (action.name)}
            <div class="row">
              <Card suit={action.suit} face={action.face} width={56} />
              <div>
                <h3>{action.name}</h3>
                <p class="note">{action.note}</p>
              </div>
            </div>
          {/each}
        </section>
      {/if}

      {#if hands}
        <section class="call">
          <h2>{text.call.title}</h2>
          <p>{text.call.text}</p>
          {@render callButton()}
          <p>{c0}<strong>{c1}</strong>{c2}</p>
        </section>
      {/if}
    </div>
  </div>

  {#if hands}{@render rule(text.finish)}{/if}

  <section>
    <h2>{hands ? text.houseRules.title : refusingText.houseRules}</h2>
    <p>{text.houseRules.text}</p>
    <!-- Folded on a phone, where all of them together are a wall of text. -->
    <div class={['rules', { spread: wide.current }]}>
      {#each houseRules as rule (rule.name)}
        {#if wide.current}
          <div>
            <h3>{rule.name}</h3>
            <p class="note">{rule.note}</p>
          </div>
        {:else}
          <details>
            <summary><h3>{rule.name}</h3></summary>
            <p class="note">{rule.note}</p>
          </details>
        {/if}
      {/each}
    </div>
  </section>

  {#if onTryLocal && onCreateRoom}
    <div class="actions">
      <button class="button-primary" onclick={onTryLocal}>
        <Icon name="phone" />
        {text.tryLocal}
      </button>
      <button class="button" onclick={onCreateRoom}>
        <Icon name="add" />
        {strings.home.createRoom}
      </button>
    </div>
  {/if}
</main>

{#snippet callButton()}
  <div class="fake-button" aria-hidden="true">
    <Icon name="call" />
    {strings.table.call}
  </div>
{/snippet}

{#snippet rule({ title, text }: { title: string; text: string })}
  <section>
    <h2>{title}</h2>
    <p>{text}</p>
  </section>
{/snippet}

{#snippet mark(allowed: boolean)}
  <svg
    width="28"
    height="28"
    viewBox="0 0 22 22"
    role="img"
    aria-label={allowed ? text.match.allowed : text.match.notAllowed}
  >
    <circle cx="11" cy="11" r="11" fill={allowed ? 'var(--card-back)' : 'var(--ink)'} />
    <path
      d={allowed ? 'M5 11 L9.5 15.5 L17 7' : 'M6 6 L16 16 M16 6 L6 16'}
      fill="none"
      stroke="var(--white)"
      stroke-width="2.6"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
{/snippet}

<style>
  .guide {
    gap: 16px;
    padding: 24px 20px 32px;
    overflow: visible;
  }

  .header {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .opening {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .pair {
    display: flex;
    gap: 4px;
  }

  .intro {
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 24px;
    line-height: 30px;
  }

  section {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 20px;
    border: 5px solid var(--wood-dark);
    border-radius: var(--button-radius);
    background: var(--cloth);
    color: var(--ink);
    font-size: 16px;
    line-height: 24px;
  }

  h2,
  h3 {
    margin: 0;
    font-family: var(--font-heading);
  }

  h2 {
    font-weight: 800;
    font-size: 26px;
    line-height: 30px;
  }

  h3 {
    font-weight: 700;
    font-size: 19px;
    line-height: 24px;
  }

  p {
    margin: 0;
  }

  .note {
    font-size: 15px;
    line-height: 21px;
  }

  .effect {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 18px;
    line-height: 24px;
  }

  .on-table {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 14px;
    border: var(--edge);
    border-radius: 12px;
    background: var(--laut);
    color: var(--white);
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 20px;
    line-height: 25px;
  }

  .framed {
    border: 4px solid var(--white);
    border-radius: 12px;
  }

  .examples {
    display: flex;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .examples li {
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    min-width: 0;
    text-align: center;
    font-size: 14px;
    line-height: 18px;
  }

  .row {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .top {
    align-items: flex-start;
  }

  .row > :global(svg) {
    flex: none;
  }

  .call {
    background: var(--kunyit);
    color: var(--ink);
  }

  .steps,
  .column {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  details {
    border-top: 2px solid var(--wood-edge);
  }

  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: var(--touch-min);
    padding: 8px 0;
    list-style: none;
    cursor: pointer;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  .spread {
    columns: 3;
    column-gap: 28px;
  }

  /* A rule may run on in the next column, so no column ends early; its name stays with its text. */
  .spread > div {
    orphans: 2;
    widows: 2;
  }

  .spread > div + div {
    margin-top: 18px;
  }

  .spread h3 {
    break-after: avoid;
  }

  .rules h3 {
    font-size: 17px;
    line-height: 22px;
  }

  /* An arrow that turns when the rule opens. */
  summary::after {
    content: '';
    flex: none;
    width: 9px;
    height: 9px;
    margin: 0 6px 4px 12px;
    border: solid var(--ink);
    border-width: 0 3px 3px 0;
    rotate: 45deg;
    transition: rotate 150ms;
  }

  details[open] > summary::after {
    margin-bottom: -4px;
    rotate: 225deg;
  }

  details .note {
    padding-bottom: 14px;
  }

  .actions {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .fake-button {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: center;
    min-height: var(--button-height-primary);
    border: 3px solid var(--ink);
    border-radius: var(--button-radius-primary);
    background: var(--white);
    box-shadow: 0 4px 0 var(--ink);
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 22px;
  }

  /* Side by side the columns are equally tall: the sections of the shorter one grow a little. */
  @media (min-width: 900px) {
    .guide {
      --screen-width: 1040px;
      gap: 20px;
      padding: 40px 48px;
    }

    .opening {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 40px;
    }

    .opening > [role='group'] {
      flex: none;
      order: 1;
      width: 400px;
    }

    .steps {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 20px;
    }

    .column {
      gap: 20px;
    }

    .column > section {
      flex: 1 1 auto;
    }

    .actions {
      flex-direction: row;
    }

    .actions > * {
      flex: 1 1 0;
    }
  }
</style>
