<script lang="ts">
  import type { Market, Seat } from '@siji/engine';
  import { strings } from '../strings';
  import ScrollFade from './ScrollFade.svelte';

  // Every coin that moved this round, the latest first, as the server wrote it down.
  let { ledger, who }: { ledger: Market['ledger']; who: (seat: Seat) => string } = $props();

  const text = strings.trading.ledger;
  let dialog: HTMLDialogElement;
  export const open = () => dialog.showModal();

  const nameOf = (side: Seat | null) => (side === null ? text.bank : who(side));
  const laps = $derived(
    [...new Set(ledger.map(({ lap }) => lap))]
      .map((lap) => ({ lap, payments: ledger.filter((one) => one.lap === lap).reverse() }))
      .reverse(),
  );
</script>

<dialog bind:this={dialog} aria-label={text.title}>
  <h2>{text.title}</h2>
  <ScrollFade direction="vertical">
    {#each laps as { lap, payments } (lap)}
      <h3>{strings.trading.lapNumber(lap)}</h3>
      <ul>
        {#each payments as { from, to, amount, reason }, index (index)}
          <li>
            <span>{text.line(nameOf(from), nameOf(to))}</span>
            <span class="reason">{text.reasons[reason]}</span>
            <strong>{strings.trading.coins(amount)}</strong>
          </li>
        {/each}
      </ul>
    {:else}
      <p>{text.empty}</p>
    {/each}
  </ScrollFade>
  <button class="button-primary" onclick={() => dialog.close()}>{strings.trading.close}</button>
</dialog>

<style>
  dialog {
    flex-direction: column;
    gap: 12px;
    width: min(420px, calc(100% - 24px));
    max-height: calc(100dvh - 40px);
    padding: 16px;
    border: 5px solid var(--wood-dark);
    border-radius: 20px;
    background: var(--cloth);
    color: var(--ink);
  }

  dialog[open] {
    display: flex;
  }

  .button-primary {
    flex: none;
  }

  h2,
  h3 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 22px;
    line-height: 26px;
  }

  h3 {
    padding-top: 8px;
    font-size: 17px;
    line-height: 22px;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto 60px;
    gap: 8px;
    padding: 4px 0;
    border-bottom: 1px solid color-mix(in srgb, var(--ink) 20%, transparent);
    font-size: 15px;
    line-height: 20px;
  }

  .reason {
    color: var(--ink-muted);
  }

  strong {
    text-align: right;
  }
</style>
