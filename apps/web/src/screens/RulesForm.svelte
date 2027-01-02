<script lang="ts">
  import { levels, type Level } from '@siji/bot';
  import {
    canTeamUp,
    hasDares,
    isCounting,
    isRacing,
    isTrading,
    seatLimit,
    type Rules,
  } from '@siji/engine';
  import { seatCounts } from '@siji/protocol';
  import type { Snippet } from 'svelte';
  import { botRules, finalRules, hasHands } from '../lib/rules';
  import { strings } from '../strings';
  import GamePicker from './GamePicker.svelte';
  import Toggle from './Toggle.svelte';

  // The rule choices, for creating a room or a match on one device, and for changing a room's
  // rules between matches. `seats` shows the seat picker, for creating a room only.
  let {
    rules = $bindable(),
    players,
    people = 1,
    seats,
    onSeats,
    oneDevice = false,
    withBots = false,
    level = $bindable(),
    dareOptions,
  }: {
    rules: Rules;
    players: number; // how many the match is for
    people?: number; // how many are in already, and need a seat in any game
    seats?: number;
    onSeats?: (count: number) => void;
    oneDevice?: boolean; // no chat, so no dares from afar
    withBots?: boolean; // a room with bots, who leave out the rules that need people
    level?: Level; // one person against bots, who leave those out as well
    dareOptions?: Snippet; // shown while the WANI! cards are on
  } = $props();

  const numberChoices = {
    pointsTarget: [200, 500, 1000],
    handSize: [5, 7, 10],
    callPenalty: [2, 4],
    juryTime: [30, 60, 120, 180],
    duration: [0, 5, 10, 15],
  } as const satisfies { [K in keyof Rules]?: readonly Rules[K][] };
  const timers: Rules['timer'][] = [0, 20, 30];
  const boards: Rules['board'][] = ['near', 'middle', 'far'];
  const dares = $derived<Rules['dare'][]>(
    oneDevice ? ['off', 'together'] : ['off', 'together', 'remote'],
  );
  // Whether there could be dares at all; `rules` still holds the choice while there cannot.
  const bots = $derived(withBots || level !== undefined);
  const teams = $derived(rules.teams && canTeamUp(players) && !bots);
  const canDare = $derived(!bots && hasDares({ ...rules, teams, dare: 'together' }));
  const dare = $derived(canDare ? rules.dare : 'off');
  // Choices that the game does not have stay in `rules`, for when the player changes back.
  const counting = $derived(isCounting(rules));
  const hands = $derived(hasHands(rules));
  const siji = $derived(hands && !counting);
  const matches = $derived<Rules['match'][]>(
    hands ? ['one', 'bestOf3', 'points'] : ['one', 'bestOf3'],
  );
  const final = $derived((bots ? botRules : finalRules)(rules, players));
  const houseRules = $derived([
    ...(siji ? (['stack', 'challenge', 'drawUntil'] as const) : []),
    ...(bots ? [] : (['punishment'] as const)),
  ]);
  // A room that has Siji Juragan starts out with a turn timer; the host may turn it off.
  function pickGame(game: Rules['game']) {
    rules.game = game;
    const inRoom = level === undefined && !oneDevice;
    if (isTrading(rules) && inRoom && rules.timer === 0) rules.timer = 30;
  }

  const offered = $derived({
    ...numberChoices,
    pointsTarget: counting && players === 2 ? ([200] as const) : numberChoices.pointsTarget,
  });
</script>

<fieldset>
  <legend>{strings.games.title}</legend>
  <GamePicker game={rules.game} {people} onPick={pickGame} />
  <p class="note">{strings.games.notes[rules.game]}</p>
</fieldset>

{#if seats !== undefined}
  <fieldset>
    <legend>{bots ? strings.bots.count : strings.createRoom.seats}</legend>
    <div class="row seats">
      {#each seatCounts.filter((count) => count <= seatLimit(rules)) as count (count)}
        <button
          type="button"
          class="choice"
          aria-pressed={seats === count}
          onclick={() => onSeats?.(count)}
        >
          {bots ? strings.bots.bots(count - 1) : strings.createRoom.people(count)}
        </button>
      {/each}
    </div>
  </fieldset>
{/if}

{#if level !== undefined}
  <fieldset>
    <legend>{strings.bots.level}</legend>
    <div class="row">
      {#each levels as choice (choice)}
        <button
          type="button"
          class="choice"
          aria-pressed={level === choice}
          onclick={() => (level = choice)}
        >
          {strings.bots.levels[choice]}
        </button>
      {/each}
    </div>
    <p class="note">{strings.bots.notes[level]}</p>
  </fieldset>
{/if}

<!-- Siji Juragan goes on until one player is left. -->
{#if !isTrading(rules)}
  <fieldset>
    <legend>{strings.setup.matchLength}</legend>
    <div class="row">
      {#each matches as match (match)}
        <button
          type="button"
          class="choice"
          aria-pressed={final.match === match}
          onclick={() => (rules.match = match)}
        >
          {strings.matchLengths[match]}
        </button>
      {/each}
    </div>
  </fieldset>
{/if}

{#if isRacing(rules)}
  <fieldset>
    <legend>{strings.boards.title}</legend>
    <div class="row">
      {#each boards as board (board)}
        <button
          type="button"
          class="choice"
          aria-pressed={rules.board === board}
          onclick={() => (rules.board = board)}
        >
          {strings.boards.names[board]}
        </button>
      {/each}
    </div>
    <p class="note">{strings.boards.notes[rules.board]}</p>
  </fieldset>
{/if}

{#if final.match === 'one' && hands}
  {@render choices(strings.setup.duration, 'duration', strings.setup.minutes)}
{:else if final.match === 'points'}
  {@render choices(strings.setup.pointsTarget, 'pointsTarget', String)}
{/if}

{#if siji || !bots}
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
          <Toggle on={rules[rule]} />
        </button>
      {/each}
      {#if hands && !bots}{@render toggle('teams', !canTeamUp(players))}{/if}
    </div>
  </fieldset>
{/if}

{#if siji && !bots}
  <fieldset>
    <legend>{strings.dareRule.title}</legend>
    <div class="row">
      {#each dares as choice (choice)}
        <button
          type="button"
          class="choice"
          aria-pressed={dare === choice}
          disabled={!canDare}
          onclick={() => (rules.dare = choice)}
        >
          {strings.dareRule.choices[choice]}
        </button>
      {/each}
    </div>
    <p class="note">{canDare ? strings.dareRule.notes[dare] : strings.dareRule.unavailable}</p>
    {#if dare !== 'off' && players === 2}<p class="note">{strings.dareRule.twoPlayers}</p>{/if}
  </fieldset>
{/if}

{#if dare !== 'off'}
  {@render choices(strings.dareRule.juryTime, 'juryTime', strings.dareRule.juryChoice)}
  {@render dareOptions?.()}
{/if}

{#if hands}
  <details class="advanced">
    <summary>{strings.setup.advanced}</summary>
    <div class="advanced-rules">
      {@render choices(strings.setup.handSize, 'handSize', strings.setup.cards)}
      {@render choices(strings.setup.callPenalty, 'callPenalty', strings.setup.cards)}
      {#if siji}
        <div class="rules">
          {@render toggle('wild4OnDraw2', !rules.stack)}
          {@render toggle('sevenZero', false)}
        </div>
      {/if}
    </div>
  </details>
{/if}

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
      {#each offered[key] as value (value)}
        <button
          type="button"
          class="choice"
          aria-pressed={final[key] === value}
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
    <Toggle on={rules[rule] && !disabled} />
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
    padding: 0 0 8px;
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 19px;
    line-height: 22px;
  }

  .row {
    display: flex;
    gap: 10px;
    padding-bottom: 4px;
  }

  .row.seats {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    row-gap: 14px;
  }

  .note {
    padding-top: 8px;
    font-size: 15px;
    line-height: 20px;
  }

  .rules {
    display: flex;
    flex-direction: column;
    padding: 2px 14px;
    border: 5px solid var(--wood-dark);
    border-radius: 14px;
    background: var(--cloth);
    color: var(--ink);
  }

  [role='switch'] {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 12px 4px 12px 0;
    border: 0;
    background: transparent;
    text-align: left;
  }

  /* The rules are lines on the menu board. */
  [role='switch'] + [role='switch'] {
    border-top: 2px dashed color-mix(in srgb, var(--ink) 25%, transparent);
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

  [role='switch']:disabled {
    opacity: 0.55;
  }

  .advanced summary {
    display: flex;
    align-items: center;
    width: fit-content;
    min-height: 44px;
    padding: 0 18px 0 14px;
    border: 2px solid var(--ink);
    border-radius: 10px;
    background: var(--cloth);
    color: var(--ink);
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
