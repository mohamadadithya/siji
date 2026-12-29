<script lang="ts">
  import type { Rules } from '@siji/engine';
  import { strings } from '../strings';

  let {
    onStart,
    onBack,
  }: { onStart: (names: [string, string], rules: Rules) => void; onBack: () => void } = $props();

  const storageKey = 'siji:local-setup';
  const defaults: Rules = {
    match: 'one',
    stack: false,
    challenge: false,
    drawUntil: false,
    timer: 0,
  };
  const matches: Rules['match'][] = ['one', 'bestOf3', 'points500'];
  const timers: Rules['timer'][] = [0, 20, 30];
  const houseRules = ['stack', 'challenge', 'drawUntil'] as const;

  // The last choices are remembered. Each stored field is checked, since storage can hold anything.
  function remembered(): { names: [string, string]; rules: Rules } {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
      if (typeof saved !== 'object' || saved === null) throw new Error('nothing saved');
      const { names, rules } = saved as {
        names?: unknown;
        rules?: Partial<Record<keyof Rules, unknown>>;
      };
      const name = (value: unknown) => (typeof value === 'string' ? value.slice(0, 12) : '');
      const list: unknown[] = Array.isArray(names) ? names : [];
      return {
        names: [name(list[0]), name(list[1])],
        rules: {
          match: matches.find((m) => m === rules?.match) ?? defaults.match,
          timer: timers.find((t) => t === rules?.timer) ?? defaults.timer,
          stack: rules?.stack === true,
          challenge: rules?.challenge === true,
          drawUntil: rules?.drawUntil === true,
        },
      };
    } catch {
      return { names: ['', ''], rules: defaults };
    }
  }

  const initial = remembered();
  let names = $state(initial.names);
  let rules = $state(initial.rules);

  function submit(event: SubmitEvent) {
    event.preventDefault();
    const players: [string, string] = [
      names[0].trim() || strings.setup.player(1),
      names[1].trim() || strings.setup.player(2),
    ];
    localStorage.setItem(storageKey, JSON.stringify({ names, rules }));
    onStart(players, { ...rules });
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
      <h1>{strings.setup.title}</h1>
    </div>

    <fieldset>
      <legend>{strings.setup.playerNames}</legend>
      <div class="row">
        {#each [0, 1] as const as index (index)}
          <input
            aria-label={strings.setup.player(index + 1)}
            placeholder={strings.setup.player(index + 1)}
            maxlength="12"
            autocomplete="off"
            bind:value={names[index]}
          />
        {/each}
      </div>
    </fieldset>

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

    <button type="submit" class="button-primary start">{strings.setup.start}</button>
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
  }

  .toggle span {
    width: 26px;
    height: 26px;
    border-radius: 13px;
    background: var(--white);
  }

  [aria-checked='true'] .toggle {
    justify-content: flex-end;
    background: var(--card-back);
  }

  .start {
    margin-top: auto;
  }
</style>
