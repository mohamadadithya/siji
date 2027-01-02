<script lang="ts">
  import { defaultRules, type Rules } from '@siji/engine';
  import { botRules, finalRules } from '../lib/rules';
  import { strings } from '../strings';
  import Icon from './Icon.svelte';
  import RulesForm from './RulesForm.svelte';

  // The host changes the room's rules for the next match.
  let {
    rules: current,
    players,
    people,
    withBots,
    onSave,
    onBack,
  }: {
    rules: Rules;
    players: number;
    people: number; // the ones who are in
    withBots: boolean;
    onSave: (rules: Rules) => void;
    onBack: () => void;
  } = $props();

  // A room made before a rule was added lacks it.
  // svelte-ignore state_referenced_locally
  let rules = $state({ ...defaultRules, ...current });

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (!withBots) return onSave(finalRules(rules, players));
    // A room stays for adults, or not, for as long as it lives.
    onSave({ ...botRules(rules, players), adult: rules.adult });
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
      <h1 class="sign">{strings.rulesEditor.title}</h1>
    </div>
    <p class="note">{strings.rulesEditor.note}</p>

    <RulesForm bind:rules {players} {people} {withBots} />

    <button type="submit" class="button-primary save">
      <Icon name="check" />
      {strings.rulesEditor.save}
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

  .note {
    margin: 0;
    font-size: 15px;
    line-height: 21px;
  }

  .save {
    margin-top: var(--push);
  }
</style>
