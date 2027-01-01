<script lang="ts">
  import { fade } from 'svelte/transition';
  import { popIn } from '../lib/motion';
  import { strings } from '../strings';

  // The coins that someone just got or paid. The news and the totals say the same.
  let { amount }: { amount: number | undefined } = $props();
</script>

{#if amount}
  <span
    class={['change', { gain: amount > 0 }]}
    aria-hidden="true"
    in:popIn
    out:fade={{ duration: 150 }}
  >
    {strings.trading.change(amount)}
  </span>
{/if}

<style>
  .change {
    display: inline-block;
    padding: 0 7px;
    border: 2px solid var(--ink);
    border-radius: 11px;
    background: var(--koral);
    color: var(--ink);
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 16px;
    line-height: 20px;
    white-space: nowrap;
  }

  .gain {
    background: var(--kunyit);
  }
</style>
