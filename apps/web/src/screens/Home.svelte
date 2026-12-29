<script lang="ts">
  import Card from '../cards/Card.svelte';
  import { strings } from '../strings';

  let { onPlayOnOneDevice }: { onPlayOnOneDevice: () => void } = $props();
</script>

<main class="screen home">
  <div class="decoration" aria-hidden="true">
    <div style:left="-28px" style:top="40px" style:rotate="-14deg">
      <Card suit="laut" face="reverse" width={150} />
    </div>
    <div style:left="118px" style:top="22px" style:rotate="4deg">
      <Card suit="koral" face="1" width={150} />
    </div>
    <div style:left="262px" style:top="62px" style:rotate="17deg">
      <Card suit="plum" face="draw2" width={150} />
    </div>
  </div>
  <div class="heading">
    <h1>{strings.title}</h1>
    <p>{strings.tagline}</p>
  </div>
  <div class="actions">
    <button class="button-primary" onclick={onPlayOnOneDevice}>{strings.playOnOneDevice}</button>
  </div>
</main>

<style>
  .home {
    background: var(--kunyit);
    padding: 0 24px 32px;
  }

  .decoration {
    position: relative;
    flex: none;
    height: 300px;
    margin: 0 -24px;
  }

  .decoration div {
    position: absolute;
  }

  .heading {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: 26px;
  }

  h1 {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 128px;
    line-height: 112px;
    letter-spacing: -3px;
  }

  p {
    max-width: 300px;
    font-size: 18px;
    line-height: 26px;
  }

  .actions {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: auto;
    padding-top: 24px;
  }
</style>
