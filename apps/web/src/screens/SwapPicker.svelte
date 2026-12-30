<script lang="ts">
  import type { Seat } from '@siji/engine';
  import { strings } from '../strings';
  import Avatar from './Avatar.svelte';

  // A 7 with the 7-0 rule and three or more players: the player picks who to swap hands with.
  let {
    players,
    onPick,
    onCancel,
  }: {
    players: { seat: Seat; name: string; count: number }[];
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
  <div class="players">
    {#each players as player (player.seat)}
      <button
        aria-label={text.player(player.name, player.count)}
        onclick={() => onPick(player.seat)}
      >
        <Avatar name={player.name} seat={player.seat} size={52} />
        <span class="name">{player.name}</span>
        <span class="count">{strings.table.cardCount(player.count)}</span>
      </button>
    {/each}
  </div>
  <button class="button button-outline" onclick={onCancel}>{text.cancel}</button>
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
    border: 0;
    border-radius: 28px;
    background: var(--white);
    text-align: left;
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

  .count {
    font-weight: 600;
    font-size: 16px;
  }

  .button {
    margin-top: var(--push);
  }

  @media (min-width: 900px) {
    .picker {
      --screen-width: 560px;
      justify-content: center;
    }
  }
</style>
