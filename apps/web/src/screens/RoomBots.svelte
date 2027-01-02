<script lang="ts">
  import { levels, type Level } from '@siji/bot';
  import type { Rules } from '@siji/engine';
  import { needsPeople } from '@siji/protocol';
  import { strings } from '../strings';
  import Toggle from './Toggle.svelte';

  // The host lets bots take the seats nobody sits in, and picks how good they are.
  let {
    level,
    rules,
    onChange,
  }: {
    level: Level | undefined; // none without bots
    rules: Rules;
    onChange: (level: Level | null) => void;
  } = $props();

  const text = strings.roomBots;
  const unavailable = $derived(needsPeople(rules));
</script>

<div class="bots">
  <button
    type="button"
    role="switch"
    aria-checked={level !== undefined}
    disabled={unavailable}
    onclick={() => onChange(level ? null : 'normal')}
  >
    <span class="description">
      <strong>{text.name}</strong>
      <span>{unavailable ? text.unavailable : text.note}</span>
    </span>
    <Toggle on={level !== undefined} />
  </button>
  {#if level}
    <div class="levels" role="group" aria-label={strings.bots.level}>
      {#each levels as choice (choice)}
        <button
          type="button"
          class="choice"
          aria-pressed={level === choice}
          onclick={() => onChange(choice)}
        >
          {strings.bots.levels[choice]}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .bots {
    padding: 0 14px;
    border: 5px solid var(--wood-dark);
    border-radius: 14px;
    background: var(--cloth);
    color: var(--ink);
  }

  [role='switch'] {
    display: flex;
    align-items: center;
    gap: 16px;
    width: 100%;
    padding: 12px 0;
    border: 0;
    background: transparent;
    color: inherit;
    text-align: left;
  }

  .description {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    font-size: 14px;
    line-height: 19px;
  }

  strong {
    font-size: 16px;
    line-height: 22px;
  }

  .levels {
    display: flex;
    gap: 10px;
    padding: 6px 0 16px;
  }
</style>
