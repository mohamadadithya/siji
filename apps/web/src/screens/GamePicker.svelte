<script lang="ts">
  import type { Rules } from '@siji/engine';
  import GameLogo from '../cards/GameLogo.svelte';
  import { strings } from '../strings';

  let { game, onPick }: { game: Rules['game']; onPick: (game: Rules['game']) => void } = $props();
  const games: Rules['game'][] = ['siji', 'ngitung', 'nolak'];
</script>

<div class="games">
  {#each games as one (one)}
    <button type="button" class="choice" aria-pressed={game === one} onclick={() => onPick(one)}>
      <GameLogo game={one} size={64} />
      {strings.games.names[one]}
    </button>
  {/each}
</div>

<style>
  .games {
    display: flex;
    gap: 10px;
  }

  .games > .choice {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    height: auto;
    padding: 10px 8px;
  }
</style>
