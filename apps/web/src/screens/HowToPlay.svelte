<script lang="ts">
  import { failedCards, refusedCards } from '@siji/engine';
  import Card from '../cards/Card.svelte';
  import type { CardFace, CardSuit } from '../cards/cards';
  import { strings } from '../strings';
  import Icon from './Icon.svelte';

  // Opened from home with both buttons, or from a match with only the back button.
  let {
    onBack,
    onTryLocal,
    onCreateRoom,
  }: { onBack: () => void; onTryLocal?: () => void; onCreateRoom?: () => void } = $props();

  const text = strings.howToPlay;
  const examples: { suit: CardSuit; face: CardFace; label: string; allowed: boolean }[] = [
    { suit: 'laut', face: '3', label: text.match.examples.color, allowed: true },
    { suit: 'koral', face: '7', label: text.match.examples.number, allowed: true },
    { suit: 'wild', face: 'wild', label: text.match.examples.wild, allowed: true },
    { suit: 'plum', face: '4', label: text.match.examples.none, allowed: false },
  ];
  // Side by side, the example cards shrink together on a narrow phone.
  const exampleGap = 14;
  let examplesWidth = $state(0);
  const exampleWidth = $derived(
    Math.max(
      0,
      Math.min(68, (examplesWidth - exampleGap * (examples.length - 1)) / examples.length),
    ),
  );
  const actionCards = [
    { suit: 'laut', face: 'skip', ...text.actions.skip },
    { suit: 'plum', face: 'reverse', ...text.actions.reverse },
    { suit: 'koral', face: 'draw2', ...text.actions.draw2 },
    { suit: 'wild', face: 'wild', ...text.actions.wild },
    { suit: 'wild', face: 'wild4', ...text.actions.wild4 },
  ] as const;
  const houseRules = [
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
  <p class="intro">{text.intro}</p>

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
          <svg
            width="28"
            height="28"
            viewBox="0 0 22 22"
            role="img"
            aria-label={example.allowed ? text.match.allowed : text.match.notAllowed}
          >
            <circle
              cx="11"
              cy="11"
              r="11"
              fill={example.allowed ? 'var(--card-back)' : 'var(--ink)'}
            />
            <path
              d={example.allowed ? 'M5 11 L9.5 15.5 L17 7' : 'M6 6 L16 16 M16 6 L6 16'}
              fill="none"
              stroke="var(--white)"
              stroke-width="2.6"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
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

  <section class="call">
    <h2>{text.call.title}</h2>
    <p>{text.call.text}</p>
    <div class="fake-button" aria-hidden="true"><Icon name="call" /> {strings.table.call}</div>
    <p>{c0}<strong>{c1}</strong>{c2}</p>
  </section>

  <section>
    <h2>{text.finish.title}</h2>
    <p>{text.finish.text}</p>
  </section>

  <section>
    <h2>{text.houseRules.title}</h2>
    <p>{text.houseRules.text}</p>
    {#each houseRules as rule (rule.name)}
      <div>
        <h3 class="small">{rule.name}</h3>
        <p class="note">{rule.note}</p>
      </div>
    {/each}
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

  h3.small {
    font-family: var(--font-body);
    font-size: 16px;
    line-height: 22px;
  }

  p {
    margin: 0;
  }

  .note {
    font-size: 15px;
    line-height: 21px;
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

  .row > :global(svg) {
    flex: none;
  }

  .call {
    background: var(--kunyit);
    color: var(--ink);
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

  /* Wide: two columns whose heights match. The tall sections 1 and 3 each sit beside two
     shorter ones (2 and 4, then 5 and 6); the page still reads 1 to 6 in order. */
  @media (min-width: 900px) {
    .guide {
      --screen-width: 1040px;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: start;
      gap: 20px;
      padding: 40px 48px;
    }

    .header,
    .intro,
    .actions {
      grid-column: 1 / -1;
    }

    section:nth-of-type(1) {
      grid-area: 3 / 1 / 5;
    }

    section:nth-of-type(2) {
      grid-area: 3 / 2;
    }

    section:nth-of-type(3) {
      grid-area: 5 / 1 / 7;
    }

    section:nth-of-type(4) {
      grid-area: 4 / 2;
    }

    section:nth-of-type(5) {
      grid-area: 5 / 2;
    }

    section:nth-of-type(6) {
      grid-area: 6 / 2;
    }

    .actions {
      grid-row: 7;
      flex-direction: row;
      margin-top: 4px;
    }

    .actions > * {
      flex: 1 1 0;
    }
  }
</style>
