<script lang="ts">
  import type { Punishment, PunishmentKind } from '@siji/engine';
  import Character from '../cards/Character.svelte';
  import { popIn } from '../lib/motion';
  import { strings } from '../strings';
  import Icon from './Icon.svelte';

  // The last place, or the losing team, picks honest or brave and gets a card everyone can read.
  // `onPick` and `onSwap` are missing for those who only watch.
  let {
    punishment,
    who,
    adult,
    onPick,
    onSwap,
  }: {
    punishment: Punishment;
    who: string;
    adult: boolean;
    onPick?: (kind: PunishmentKind) => void;
    onSwap?: () => void;
  } = $props();

  const text = strings.punishment;
  const cards = $derived(adult ? strings.adult.punishments : text.cards);
  const kinds = ['honest', 'brave'] as const;
  const suits = { honest: 'laut', brave: 'koral' } as const;
</script>

<section aria-label={text.title}>
  <h2>{text.for(who)}</h2>
  {#if punishment.kind && punishment.card !== null}
    {#key punishment.card}
      <div class={['card', punishment.kind]} aria-live="polite" in:popIn>
        <Character suit={suits[punishment.kind]} size={56} />
        <div>
          <strong>{text.kinds[punishment.kind]}</strong>
          <p>{cards[punishment.kind][punishment.card]}</p>
        </div>
      </div>
    {/key}
    {#if onSwap && !punishment.swapped}
      <button class="link" onclick={onSwap}><Icon name="swap" /> {text.swap}</button>
    {/if}
  {:else if onPick}
    <div class="kinds">
      {#each kinds as kind (kind)}
        <button class={kind} onclick={() => onPick(kind)}>
          <Icon name={kind} size={26} />
          {text.kinds[kind]}
        </button>
      {/each}
    </div>
  {:else}
    <p>{text.waiting(who)}</p>
  {/if}
</section>

<style>
  section {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 16px 20px;
    border: var(--edge);
    border-radius: 16px;
    background: var(--cloth);
    color: var(--ink);
    box-shadow: var(--lift);
    font-size: 16px;
    line-height: 22px;
  }

  h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 22px;
    line-height: 26px;
  }

  .kinds {
    display: flex;
    gap: 10px;
  }

  .kinds button {
    display: flex;
    flex: 1 1 0;
    align-items: center;
    justify-content: center;
    gap: 8px;
    height: 60px;
    border: var(--edge);
    border-radius: 14px;
    box-shadow: var(--lift);
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 22px;
  }

  .honest {
    background: var(--laut);
    color: var(--white);
  }

  .brave {
    background: var(--koral);
    color: var(--ink);
  }

  .card {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 16px;
    border: var(--edge);
    border-radius: 14px;
  }

  .card > :global(svg) {
    flex: none;
  }

  .card strong {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 20px;
  }

  .card p {
    font-weight: 600;
    font-size: 17px;
    line-height: 23px;
  }

  .link {
    align-self: center;
  }
</style>
