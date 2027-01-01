<script lang="ts">
  import { defaultRules, seatLimit, type Rules } from '@siji/engine';
  import GameLogo from '../cards/GameLogo.svelte';
  import { strings } from '../strings';

  // `people`: how many have to fit in; a game for fewer cannot be picked.
  let {
    game,
    people = 1,
    onPick,
  }: { game: Rules['game']; people?: number; onPick: (game: Rules['game']) => void } = $props();
  const games: Rules['game'][] = ['siji', 'ngitung', 'nolak', 'sijido', 'juragan'];
  const limitOf = (one: Rules['game']) => seatLimit({ ...defaultRules, game: one });
  const tooSmall = $derived(games.filter((one) => people > limitOf(one)));
</script>

<div class="games">
  {#each games as one (one)}
    <button
      type="button"
      class="choice"
      aria-pressed={game === one}
      disabled={tooSmall.includes(one)}
      onclick={() => onPick(one)}
    >
      <GameLogo game={one} size={64} />
      {strings.games.names[one]}
    </button>
  {/each}
</div>
{#each tooSmall as one (one)}
  <p>{strings.games.tooMany(strings.games.names[one], limitOf(one))}</p>
{/each}

<style>
  .games {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px 10px;
  }

  .games > .choice {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    height: auto;
    padding: 10px 8px;
  }

  p {
    padding-top: 10px;
    font-size: 15px;
    line-height: 20px;
  }
</style>
