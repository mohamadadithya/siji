<script lang="ts">
  import type { Seat } from '@siji/engine';
  import { strings } from '../strings';
  import Avatar from './Avatar.svelte';
  import Icon from './Icon.svelte';

  // A 7 with the 7-0 rule and three or more players: the player picks who to swap hands with.
  let {
    players,
    onPick,
    onCancel,
  }: {
    players: { seat: Seat; name: string; count: number; mate: boolean }[];
    onPick: (seat: Seat) => void;
    onCancel: () => void;
  } = $props();

  const text = strings.swapPicker;
</script>

<main class="screen fit picker">
  <div class="heading">
    <h1>{text.title}</h1>
    <p>{text.note}</p>
  </div>
  <div class={['players', { crowd: players.length > 4, packed: players.length > 7 }]}>
    {#each players as player (player.seat)}
      <button
        aria-label={text.player(player.name, player.count) +
          (player.mate ? `, ${strings.teams.mate}` : '')}
        onclick={() => onPick(player.seat)}
      >
        <Avatar name={player.name} seat={player.seat} size={players.length > 7 ? 40 : 52} />
        <span class="name"><span class={{ mate: player.mate }}>{player.name}</span></span>
        <span class="count">{strings.table.cardCount(player.count)}</span>
      </button>
    {/each}
  </div>
  <button class="button" onclick={onCancel}><Icon name="close" /> {text.cancel}</button>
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

  .players {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .players button {
    display: flex;
    align-items: center;
    gap: 14px;
    min-height: 76px;
    padding: 12px 20px;
    border: var(--edge);
    border-radius: 14px;
    background: var(--cloth);
    box-shadow: var(--lift);
    text-align: left;
  }

  /* Five others or more: two columns, so every name still fits the screen's height. */
  .crowd {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .crowd button {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 0 10px;
    padding: 10px 14px;
  }

  .crowd button > :global(.avatar) {
    grid-row: span 2;
  }

  .crowd .name {
    align-self: end;
    font-size: 18px;
    line-height: 22px;
  }

  .crowd .count {
    align-self: start;
    font-size: 14px;
  }

  .name {
    flex: 1 1 auto;
    overflow: hidden;
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 22px;
    line-height: 26px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Someone on this player's team, marked as on the table. */
  .mate {
    padding: 0 6px;
    border-radius: 8px;
    background: var(--ink);
    color: var(--white);
  }

  .count {
    font-weight: 600;
    font-size: 16px;
  }

  .button {
    margin-top: var(--push);
  }

  @media (max-height: 720px) {
    .picker {
      gap: 16px;
      padding: 20px 20px 16px;
    }

    .crowd {
      gap: 8px;
    }

    .crowd button {
      min-height: 60px;
      padding: 4px 12px;
    }

    .packed button {
      min-height: 48px;
    }
  }

  @media (min-width: 900px) {
    .picker {
      --screen-width: 560px;
      justify-content: center;
    }
  }
</style>
