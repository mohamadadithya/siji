<script lang="ts">
  import { canTeamUp, type Rules } from '@siji/engine';
  import { seatCounts } from '@siji/protocol';
  import { strings } from '../strings';

  // The rule choices, for creating a room or a match on one device, and for changing a room's
  // rules between matches. `seats` shows the seat picker, for creating a room only.
  let {
    rules = $bindable(),
    players,
    seats,
    onSeats,
  }: {
    rules: Rules;
    players: number; // how many the match is for
    seats?: number;
    onSeats?: (count: number) => void;
  } = $props();

  const matches: Rules['match'][] = ['one', 'bestOf3', 'points'];
  const numberChoices = {
    pointsTarget: [200, 500, 1000],
    handSize: [5, 7, 10],
    callPenalty: [2, 4],
  } as const satisfies { [K in keyof Rules]?: readonly Rules[K][] };
  const timers: Rules['timer'][] = [0, 20, 30];
  const houseRules = ['stack', 'challenge', 'drawUntil', 'punishment'] as const;
</script>

{#if seats !== undefined}
  <fieldset>
    <legend>{strings.createRoom.seats}</legend>
    <div class="row seats">
      {#each seatCounts as count (count)}
        <button
          type="button"
          class="choice"
          aria-pressed={seats === count}
          onclick={() => onSeats?.(count)}
        >
          {strings.createRoom.people(count)}
        </button>
      {/each}
    </div>
  </fieldset>
{/if}

<fieldset>
  <legend>{strings.setup.matchLength}</legend>
  <div class="row">
    {#each matches as match (match)}
      <button
        type="button"
        class="choice tall"
        aria-pressed={rules.match === match}
        onclick={() => (rules.match = match)}
      >
        {strings.matchLengths[match]}
      </button>
    {/each}
  </div>
</fieldset>

{#if rules.match === 'points'}
  {@render choices(strings.setup.pointsTarget, 'pointsTarget', String)}
{/if}

<fieldset>
  <legend>{strings.setup.houseRules}</legend>
  <div class="rules">
    {#each houseRules as rule (rule)}
      <button
        type="button"
        role="switch"
        aria-checked={rules[rule]}
        onclick={() => (rules[rule] = !rules[rule])}
      >
        <span class="description">
          <span class="name">{strings.houseRules[rule].name}</span>
          <span>{strings.houseRules[rule].note}</span>
        </span>
        <span class="toggle"><span></span></span>
      </button>
    {/each}
    {@render toggle('teams', !canTeamUp(players))}
  </div>
</fieldset>

<details class="advanced">
  <summary>{strings.setup.advanced}</summary>
  <div class="advanced-rules">
    {@render choices(strings.setup.handSize, 'handSize', strings.setup.cards)}
    {@render choices(strings.setup.callPenalty, 'callPenalty', strings.setup.cards)}
    <div class="rules">
      {@render toggle('wild4OnDraw2', !rules.stack)}
      {@render toggle('sevenZero', false)}
    </div>
  </div>
</details>

<fieldset>
  <legend>{strings.setup.turnTimer}</legend>
  <div class="row">
    {#each timers as timer (timer)}
      <button
        type="button"
        class="choice"
        aria-pressed={rules.timer === timer}
        onclick={() => (rules.timer = timer)}
      >
        {strings.turnTimers[timer]}
      </button>
    {/each}
  </div>
</fieldset>

{#snippet choices(
  legend: string,
  key: keyof typeof numberChoices,
  label: (value: number) => string,
)}
  <fieldset>
    <legend>{legend}</legend>
    <div class="row">
      {#each numberChoices[key] as value (value)}
        <button
          type="button"
          class="choice"
          aria-pressed={rules[key] === value}
          onclick={() => (rules = { ...rules, [key]: value })}
        >
          {label(value)}
        </button>
      {/each}
    </div>
  </fieldset>
{/snippet}

{#snippet toggle(rule: 'teams' | 'wild4OnDraw2' | 'sevenZero', disabled: boolean)}
  <button
    type="button"
    role="switch"
    aria-checked={rules[rule] && !disabled}
    {disabled}
    onclick={() => (rules[rule] = !rules[rule])}
  >
    <span class="description">
      <span class="name">{strings.houseRules[rule].name}</span>
      <span>{strings.houseRules[rule].note}</span>
    </span>
    <span class="toggle"><span></span></span>
  </button>
{/snippet}

<style>
  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    padding: 0 0 6px;
    font-weight: 600;
    font-size: 15px;
    line-height: 20px;
  }

  .row {
    display: flex;
    gap: 8px;
  }

  .row.seats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .choice {
    flex: 1 1 0;
    height: 52px;
    border: 0;
    border-radius: 18px;
    background: var(--white);
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 18px;
    line-height: 20px;
    white-space: pre-line;
    transition:
      background-color 180ms,
      color 180ms,
      scale 120ms ease-out;
  }

  .choice:active {
    scale: 0.96;
  }

  .choice.tall {
    height: 68px;
  }

  .choice[aria-pressed='true'] {
    background: var(--ink);
    color: var(--white);
  }

  .rules {
    display: flex;
    flex-direction: column;
    padding: 4px 16px;
    border-radius: 22px;
    background: var(--white);
  }

  [role='switch'] {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 11px 0;
    border: 0;
    background: transparent;
    text-align: left;
  }

  .description {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    font-size: 14px;
    line-height: 19px;
  }

  .name {
    font-weight: 700;
    font-size: 16px;
    line-height: 22px;
  }

  .toggle {
    display: flex;
    flex: none;
    width: 56px;
    height: 34px;
    padding: 4px;
    border-radius: 17px;
    background: var(--ink-muted);
    transition: background-color 200ms;
  }

  /* The knob slides across and overshoots a little, like the other springy controls. */
  .toggle span {
    width: 26px;
    height: 26px;
    border-radius: 13px;
    background: var(--white);
    transition: translate 280ms cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  [aria-checked='true'] .toggle {
    background: var(--card-back);
  }

  [aria-checked='true'] .toggle span {
    translate: 22px;
  }

  [role='switch']:disabled {
    opacity: 0.55;
  }

  .advanced summary {
    display: flex;
    align-items: center;
    min-height: 44px;
    font-weight: 700;
    font-size: 16px;
    cursor: pointer;
  }

  .advanced summary::after {
    width: 9px;
    height: 9px;
    margin: -4px 0 0 12px;
    border-right: 3px solid currentColor;
    border-bottom: 3px solid currentColor;
    transform: rotate(45deg);
    transition:
      transform 220ms ease-out,
      margin-top 220ms ease-out;
    content: '';
  }

  .advanced[open] summary::after {
    margin-top: 4px;
    transform: rotate(-135deg);
  }

  /* The advanced rules unfold instead of appearing at once, where the browser can animate it. */
  .advanced {
    interpolate-size: allow-keywords;
  }

  .advanced::details-content {
    block-size: 0;
    overflow: hidden;
    transition:
      block-size 280ms ease-out,
      content-visibility 280ms allow-discrete;
  }

  .advanced[open]::details-content {
    block-size: auto;
  }

  .advanced-rules {
    display: flex;
    flex-direction: column;
    gap: 18px;
    padding-top: 8px;
  }
</style>
