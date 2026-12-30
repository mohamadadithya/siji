<script lang="ts">
  import type { Card as EngineCard, Color } from '@siji/engine';
  import Card from '../cards/Card.svelte';
  import { looks } from '../cards/cards';
  import Character from '../cards/Character.svelte';
  import { cardProps } from '../cards/fromEngine';
  import { strings } from '../strings';
  import ScrollFade from './ScrollFade.svelte';

  let {
    hand,
    opponentName,
    onPick,
    onCancel,
  }: {
    hand: EngineCard[];
    opponentName: string;
    onPick: (color: Color) => void;
    onCancel: () => void;
  } = $props();

  const colors: Color[] = ['koral', 'kunyit', 'laut', 'plum'];
</script>

<main class="screen picker">
  <div class="heading">
    <h1>{strings.colorPicker.title}</h1>
    <p>{strings.colorPicker.opponentFollows(opponentName)}</p>
  </div>
  <div class="colors">
    {#each colors as color (color)}
      <button
        style:background="var(--{color})"
        style:color={looks[color].fg}
        onclick={() => onPick(color)}
      >
        <Character suit={color} />
        {strings.colors[color]}
      </button>
    {/each}
  </div>
  <div class="rest">
    <p>{strings.colorPicker.yourCards}</p>
    <ScrollFade>
      <div class="cards">
        {#each hand as card (card.id)}
          <Card {...cardProps(card)} width={88} />
        {/each}
      </div>
    </ScrollFade>
  </div>
  <button class="button button-outline" onclick={onCancel}>{strings.colorPicker.cancel}</button>
</main>

<style>
  .picker {
    gap: 24px;
    padding: 36px 20px 24px;
  }

  .heading {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    text-align: center;
  }

  h1 {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 36px;
    line-height: 40px;
  }

  .heading p {
    font-size: 16px;
    line-height: 22px;
  }

  .colors {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .colors button {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    height: clamp(140px, 22dvh, 184px);
    border: 0;
    border-radius: 36px;
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 22px;
    line-height: 26px;
  }

  .rest {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    font-weight: 600;
    font-size: 15px;
    line-height: 20px;
  }

  .cards {
    display: flex;
    justify-content: safe center;
  }

  .cards > :global(svg + svg) {
    margin-left: -40px;
  }

  .button {
    margin-top: var(--push);
  }

  /* Wide: the four colors in one row. */
  @media (min-width: 900px) {
    .picker {
      --screen-width: 880px;
      justify-content: center;
      padding: 40px 48px;
    }

    .colors {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }

    .colors button {
      height: 220px;
    }

    .button-outline {
      align-self: center;
      width: 360px;
    }
  }
</style>
