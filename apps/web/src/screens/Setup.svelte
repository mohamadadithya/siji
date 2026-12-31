<script lang="ts">
  import { levels, type Level } from '@siji/bot';
  import { defaultRules, maxPlayers, minPlayers, seatLimit, type Rules } from '@siji/engine';
  import { isRules, nameMaxLength, seatCounts } from '@siji/protocol';
  import { strings } from '../strings';
  import { botRules, finalRules } from '../lib/rules';
  import AdultSwitch from './AdultSwitch.svelte';
  import Icon from './Icon.svelte';
  import RulesForm from './RulesForm.svelte';

  // Single-device play names every player, two to ten. Creating an online room names only the
  // creator and picks how many seats the room has; a match against bots does the same.
  let {
    mode,
    adult = $bindable(),
    onStart,
    onBack,
    busy = false,
    error = null,
  }: {
    mode: 'local' | 'room' | 'bots';
    adult: boolean;
    onStart: (names: string[], rules: Rules, seats: number, level: Level) => void;
    onBack: () => void;
    busy?: boolean;
    error?: string | null;
  } = $props();

  // svelte-ignore state_referenced_locally
  const { local, bots, text, storageKey } = {
    local: { local: true, bots: false, text: strings.setup, storageKey: 'siji:local-setup' },
    room: { local: false, bots: false, text: strings.createRoom, storageKey: 'siji:room-setup' },
    bots: { local: false, bots: true, text: strings.bots, storageKey: 'siji:bot-setup' },
  }[mode];
  const placeholder = (index: number) =>
    bots ? strings.bots.you : strings.setup.player(index + 1);

  // The last choices are remembered. Storage can hold anything, so the rules are checked whole;
  // fields added since they were saved take their usual value.
  function remembered() {
    const blank = {
      names: local ? ['', ''] : [''],
      rules: defaultRules,
      seats: minPlayers as number,
      level: 'normal' as Level,
    };
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
      if (typeof saved !== 'object' || saved === null) throw new Error('nothing saved');
      const { names, rules, seats, level } = saved as {
        names?: unknown;
        rules?: object;
        seats?: unknown;
        level?: unknown;
      };
      const name = (value: unknown) =>
        typeof value === 'string' ? value.slice(0, nameMaxLength) : '';
      const list: unknown[] = Array.isArray(names) ? names : [];
      const count = local ? Math.min(Math.max(list.length, minPlayers), maxPlayers) : 1;
      const merged = { ...defaultRules, ...rules };
      return {
        names: Array.from({ length: count }, (_, index) => name(list[index])),
        rules: isRules(merged) ? merged : defaultRules,
        seats: seatCounts.find((choice) => choice === seats) ?? minPlayers,
        level: levels.find((choice) => choice === level) ?? blank.level,
      };
    } catch {
      return blank;
    }
  }

  const initial = remembered();
  let names = $state(initial.names);
  let rules = $state(initial.rules);
  let seats = $state(initial.seats);
  let level = $state(initial.level);
  // A game for fewer players leaves the remembered choice alone.
  const limit = $derived(seatLimit(rules));
  const players = $derived(local ? names.length : Math.min(seats, limit));
  const chosenRules = $derived((bots ? botRules : finalRules)(rules, players));

  // Only a match with WANI! cards has a version for adults.
  $effect(() => {
    if (chosenRules.dare === 'off') adult = false;
  });

  function submit(event: SubmitEvent) {
    event.preventDefault();
    localStorage.setItem(storageKey, JSON.stringify({ names, rules, seats, level }));
    onStart(
      names.map((name, index) => name.trim() || placeholder(index)),
      { ...chosenRules, adult },
      players,
      level,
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
      <h1 class="sign">{text.title}</h1>
    </div>

    <fieldset>
      <legend>{text.names}</legend>
      <div class={['names', { many: names.length > 2 }]}>
        {#each names.keys() as index (index)}
          <div class="name-field">
            <input
              class="field"
              aria-label={local ? strings.setup.player(index + 1) : text.names}
              placeholder={placeholder(index)}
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
      {#if local && names.length < limit}
        <button type="button" class="add" onclick={() => (names = [...names, ''])}>
          <Icon name="add" />
          {strings.setup.addPlayer}
        </button>
      {/if}
    </fieldset>

    <RulesForm
      bind:rules
      bind:level={() => (bots ? level : undefined), (choice) => (level = choice ?? level)}
      {players}
      people={names.length}
      seats={local ? undefined : players}
      onSeats={(count) => (seats = count)}
      oneDevice={local}
    >
      {#snippet dareOptions()}
        <AdultSwitch bind:on={adult} oneDevice={local} />
      {/snippet}
    </RulesForm>

    <p class="error" aria-live="assertive">{error ?? ''}</p>
    <button type="submit" class="button-primary" disabled={busy}>
      <Icon name={mode === 'room' ? 'add' : 'play'} />
      {text.start}
    </button>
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

  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    padding: 0 0 6px;
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 19px;
    line-height: 22px;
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
    border: var(--edge);
    border-radius: 12px;
    background: var(--cloth);
  }

  .add {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    height: 48px;
    margin-top: 8px;
    border: 3px dashed var(--on-wall);
    border-radius: 16px;
    background: transparent;
    color: var(--on-wall);
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 17px;
  }

  input {
    flex: 1 1 0;
    min-width: 0;
    height: 52px;
    padding: 0 14px;
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 20px;
  }

  .error {
    min-height: 20px;
    margin-top: var(--push);
    font-weight: 600;
    font-size: 15px;
    line-height: 20px;
  }
</style>
