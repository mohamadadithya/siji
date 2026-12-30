<script lang="ts">
  import { defaultRules, maxPlayers, minPlayers, type Rules } from '@siji/engine';
  import { isRules, nameMaxLength, seatCounts } from '@siji/protocol';
  import { strings } from '../strings';

  // Single-device play names every player, two to four. Creating an online room names only the
  // creator and picks how many seats the room has.
  let {
    mode,
    onStart,
    onBack,
    busy = false,
    error = null,
  }: {
    mode: 'local' | 'room';
    onStart: (names: string[], rules: Rules, seats: number) => void;
    onBack: () => void;
    busy?: boolean;
    error?: string | null;
  } = $props();

  // svelte-ignore state_referenced_locally
  const local = mode === 'local';
  const text = local ? strings.setup : strings.createRoom;
  const storageKey = local ? 'siji:local-setup' : 'siji:room-setup';
  const matches: Rules['match'][] = ['one', 'bestOf3', 'points'];
  const numberChoices = {
    pointsTarget: [200, 500, 1000],
    handSize: [5, 7, 10],
    callPenalty: [2, 4],
  } as const satisfies { [K in keyof Rules]?: readonly Rules[K][] };
  const timers: Rules['timer'][] = [0, 20, 30];
  const houseRules = ['stack', 'challenge', 'drawUntil'] as const;

  // The last choices are remembered. Storage can hold anything, so the rules are checked whole;
  // fields added since they were saved take their usual value.
  function remembered(): { names: string[]; rules: Rules; seats: number } {
    const blank = local ? ['', ''] : [''];
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
      if (typeof saved !== 'object' || saved === null) throw new Error('nothing saved');
      const { names, rules, seats } = saved as { names?: unknown; rules?: object; seats?: unknown };
      const name = (value: unknown) =>
        typeof value === 'string' ? value.slice(0, nameMaxLength) : '';
      const list: unknown[] = Array.isArray(names) ? names : [];
      const count = local ? Math.min(Math.max(list.length, minPlayers), maxPlayers) : 1;
      const merged = { ...defaultRules, ...rules };
      return {
        names: Array.from({ length: count }, (_, index) => name(list[index])),
        rules: isRules(merged) ? merged : defaultRules,
        seats: seatCounts.find((choice) => choice === seats) ?? minPlayers,
      };
    } catch {
      return { names: blank, rules: defaultRules, seats: minPlayers };
    }
  }

  const initial = remembered();
  let names = $state(initial.names);
  let rules = $state(initial.rules);
  let seats = $state(initial.seats);

  function submit(event: SubmitEvent) {
    event.preventDefault();
    localStorage.setItem(storageKey, JSON.stringify({ names, rules, seats }));
    onStart(
      names.map((name, index) => name.trim() || strings.setup.player(index + 1)),
      { ...rules, wild4OnDraw2: rules.stack && rules.wild4OnDraw2 },
      local ? names.length : seats,
    );
  }
</script>

<main class="screen">
  <form onsubmit={submit}>
    <div class="header">
      <button type="button" class="icon-button" aria-label={strings.back} onclick={onBack}>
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
      <h1>{text.title}</h1>
    </div>

    <fieldset>
      <legend>{text.names}</legend>
      <div class={['names', { many: names.length > 2 }]}>
        {#each names.keys() as index (index)}
          <div class="name-field">
            <input
              aria-label={local ? strings.setup.player(index + 1) : text.names}
              placeholder={strings.setup.player(index + 1)}
              maxlength={nameMaxLength}
              autocomplete="off"
              bind:value={names[index]}
            />
            {#if local && index >= minPlayers}
              <button
                type="button"
                class="remove"
                aria-label={strings.setup.removePlayer(index + 1)}
                onclick={() => (names = names.filter((_, other) => other !== index))}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                  <path
                    d="M3 3 L13 13 M13 3 L3 13"
                    stroke="currentColor"
                    stroke-width="3"
                    stroke-linecap="round"
                  />
                </svg>
              </button>
            {/if}
          </div>
        {/each}
      </div>
      {#if local && names.length < maxPlayers}
        <button type="button" class="add" onclick={() => (names = [...names, ''])}>
          {strings.setup.addPlayer}
        </button>
      {/if}
    </fieldset>

    {#if !local}
      <fieldset>
        <legend>{strings.createRoom.seats}</legend>
        <div class="row">
          {#each seatCounts as count (count)}
            <button
              type="button"
              class="choice"
              aria-pressed={seats === count}
              onclick={() => (seats = count)}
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

    {#snippet toggle(rule: 'wild4OnDraw2' | 'sevenZero', disabled: boolean)}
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

    <p class="error" aria-live="assertive">{error ?? ''}</p>
    <button type="submit" class="button-primary" disabled={busy}>{text.start}</button>
  </form>
</main>

<style>
  form {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 18px;
    padding: 24px 20px;
  }

  .header {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  h1 {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 32px;
    line-height: 36px;
  }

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

  .names {
    display: grid;
    grid-auto-columns: minmax(0, 1fr);
    grid-auto-flow: column;
    gap: 8px;
  }

  .names.many {
    grid-auto-flow: row;
  }

  .name-field {
    display: flex;
    gap: 6px;
    min-width: 0;
  }

  .remove {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 52px;
    border: 0;
    border-radius: 16px;
    background: var(--white);
  }

  .add {
    width: 100%;
    height: 48px;
    margin-top: 8px;
    border: 3px dashed var(--ink);
    border-radius: 16px;
    background: transparent;
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 17px;
  }

  input {
    flex: 1 1 0;
    min-width: 0;
    height: 52px;
    border: 2px solid var(--ink-muted);
    border-radius: 16px;
    background: var(--white);
    padding: 0 14px;
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 20px;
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

  .error {
    min-height: 20px;
    margin-top: var(--push);
    font-weight: 600;
    font-size: 15px;
    line-height: 20px;
  }
</style>
