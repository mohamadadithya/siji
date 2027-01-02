<script lang="ts">
  import { tumbleTime } from '@siji/protocol/walk';
  import { strings } from '../strings';
  import Die from './Die.svelte';

  // The two dice of Siji Juragan: still, or up in the air before they land on `dice`.
  let {
    dice,
    size,
    tumbling = false,
  }: { dice: [number, number]; size: number; tumbling?: boolean } = $props();

  const faceTime = 80;
  let turned = $state(0);
  let landed = $state(false);
  // The numbers are there while the dice are still up in the air, so they land on them.
  $effect(() => {
    if (!tumbling) return;
    landed = false;
    const faces = setInterval(() => (turned += 1), faceTime);
    const landing = setTimeout(() => (landed = true), tumbleTime * 0.4);
    return () => {
      clearInterval(faces);
      clearTimeout(landing);
    };
  });
  const faceOf = (value: number, index: number) =>
    tumbling && !landed ? ((value + turned + index * 2) % 6) + 1 : value;
</script>

<span
  class="dice"
  role="img"
  aria-label={tumbling ? strings.racing.rolling : strings.trading.dice(...dice)}
>
  {#each dice as value, index (index)}
    <span class={{ tumbling }} style:--tumble="{tumbleTime - index * 90}ms">
      <Die value={faceOf(value, index)} {size} />
    </span>
  {/each}
</span>

<style>
  .dice {
    display: flex;
    justify-content: center;
    gap: 8px;
  }

  .dice > span {
    display: flex;
  }

  .tumbling {
    animation: tumble var(--tumble) cubic-bezier(0.3, 0, 0.4, 1);
  }
</style>
