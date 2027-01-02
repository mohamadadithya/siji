<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import type { RaceScene } from '../lib/demos';
  import { reduced } from '../lib/motion';
  import { tumbleTime } from '@siji/protocol/walk';
  import { strings } from '../strings';
  import RaceBoard from './RaceBoard.svelte';
  import RollingDie from './RollingDie.svelte';

  // The picture of one scene of the Siji-do example: the real board and die, without buttons.
  let { scene, player }: { scene: RaceScene; player: Snippet<['me' | 'rival']> } = $props();

  const names = strings.howToPlay.demo;
  let race = $state.raw(untrack(() => scene.race));
  let last = untrack(() => scene.rolled);
  // The pawn sets off once the die has landed.
  $effect(() => {
    const { race: next, rolled } = scene;
    const tumbles = rolled !== null && rolled !== last && !reduced.current;
    last = rolled;
    const timer = setTimeout(() => (race = next), tumbles ? tumbleTime : 0);
    return () => clearTimeout(timer);
  });
</script>

<div class="side">{@render player('rival')}</div>
<div class="table">
  <div class="board">
    <RaceBoard {race} nameOf={(seat) => (seat === 0 ? names.me : names.rival)} />
  </div>
</div>
<div class="side">
  {@render player('me')}
  <RollingDie rolled={scene.rolled} used={false} />
</div>

<style>
  .side {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 56px;
    padding: 6px 12px;
  }

  .table {
    display: flex;
    justify-content: center;
    padding: 10px;
    border-block: 6px solid var(--wood-dark);
    background: var(--taplak);
  }

  .board {
    width: min(100%, 270px);
    aspect-ratio: 1;
  }
</style>
