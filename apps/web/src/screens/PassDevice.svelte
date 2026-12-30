<script lang="ts">
  import Card from '../cards/Card.svelte';
  import { strings } from '../strings';

  let {
    name,
    lastMove,
    onReveal,
  }: { name: string; lastMove: string | null; onReveal: () => void } = $props();
</script>

<main class="screen pass">
  <div class="cards" aria-hidden="true">
    <div style:left="62px" style:top="120px" style:rotate="-10deg">
      <Card suit="back" width={150} />
    </div>
    <div class="second" style:left="172px" style:top="132px" style:rotate="9deg">
      <Card suit="back" width={150} />
    </div>
  </div>
  <div class="content">
    <h1>{strings.passDevice.turnOf(name)}</h1>
    <p>{strings.passDevice.handOver}</p>
    {#if lastMove}<p class="last-move">{lastMove}</p>{/if}
  </div>
  <button class="button-primary reveal" onclick={onReveal}>{strings.passDevice.reveal}</button>
</main>

<style>
  .pass {
    --screen-bg: var(--laut);
    color: var(--white);
    padding: 0 20px 32px;
  }

  .cards {
    position: relative;
    flex: none;
    height: 400px;
    margin: 0 -20px;
  }

  .cards div {
    position: absolute;
  }

  .second {
    border: 4px solid var(--laut);
    border-radius: 26px;
  }

  .content {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    text-align: center;
  }

  h1 {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 48px;
    line-height: 50px;
  }

  p {
    max-width: 290px;
    font-size: 18px;
    line-height: 26px;
  }

  .last-move {
    margin-top: 8px;
    max-width: none;
    font-weight: 700;
  }

  .reveal {
    min-height: 72px;
    margin-top: var(--push);
    border-radius: 26px;
    background: var(--kunyit);
    color: var(--ink);
    font-size: 24px;
  }
</style>
