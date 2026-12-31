<script lang="ts">
  import type { Card as EngineCard, Color } from '@siji/engine';
  import Card from '../cards/Card.svelte';
  import { lookOf } from '../cards/cards';
  import Character from '../cards/Character.svelte';
  import { cardProps } from '../cards/fromEngine';
  import { fitHeight } from '../lib/fit';
  import { theme } from '../lib/theme.svelte';
  import { strings } from '../strings';
  import Icon from './Icon.svelte';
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

<main class="screen fit picker">
  <div class="heading">
    <h1>{strings.colorPicker.title}</h1>
    <p>{strings.colorPicker.opponentFollows(opponentName)}</p>
  </div>
  <div class="colors fit-region" {@attach fitHeight(380, 132)}>
    {#each colors as color (color)}
      <button
        style:background="var(--card-{color})"
        style:color={lookOf(color, theme.night).fg}
        onclick={() => onPick(color)}
      >
        <span class="character"><Character suit={color} /></span>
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
  <button class="button" onclick={onCancel}>
    <Icon name="close" />
    {strings.colorPicker.cancel}
  </button>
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

  /* The colors take the height the rest leaves, between 2 × 100 px and the design's
     2 × 184 px. The character shrinks with them; its label and the space around it do not
     (132 px of the 380: two labels, two gaps and the room above and below). */
  .colors {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-auto-rows: minmax(0, 1fr);
    gap: 12px;
    min-height: 200px;
    max-height: 380px;
  }

  .character {
    display: flex;
    zoom: var(--fit, 1);
  }

  .colors button {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    border: 4px solid var(--ink);
    border-radius: 20px;
    box-shadow: 0 5px 0 var(--ink);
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

  /* A short phone: tighter spacing and a smaller look at the hand, so the colors keep room
     and the cancel button needs no scrolling. */
  @media (max-width: 899px) and (max-height: 640px) {
    .picker {
      gap: 16px;
      padding: 24px 20px 16px;
    }

    .cards {
      zoom: 0.75;
    }
  }

  @media (max-width: 899px) and (max-height: 580px) {
    .cards {
      zoom: 0.6;
    }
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

    .button {
      align-self: center;
      width: 360px;
    }
  }
</style>
