<script lang="ts">
  import { playableCardIds, type Card as EngineCard, type PlayerView } from '@siji/engine';
  import Card from '../cards/Card.svelte';
  import { cardLabel, cardProps } from '../cards/fromEngine';
  import { secondsLeft } from '../lib/countdown.svelte';
  import type { GameClient } from '../lib/game-client.svelte';
  import { strings } from '../strings';

  let {
    view,
    client,
    opponentName,
    onWild,
    onExit,
  }: {
    view: PlayerView;
    client: GameClient;
    opponentName: string;
    onWild: (cardId: string) => void;
    onExit: () => void;
  } = $props();

  const ringLength = 145; // circumference of the timer ring, r = 23
  const opponent = $derived(view.seat === 0 ? 1 : 0);
  const myTurn = $derived(view.turn === view.seat);
  const canDraw = $derived(myTurn && view.phase === 'turn');
  const playable = $derived(new Set(playableCardIds(view)));
  const opponentBacks = $derived(
    Array.from({ length: Math.min(view.opponentCount, 7) }, (_, i) => i),
  );
  const timer = secondsLeft(() => client.deadline);
  let menu: HTMLDialogElement;

  // First tap selects, second tap plays. A selection made before the state changed is dropped.
  let selection = $state<{ cardId: string; rev: number } | null>(null);
  const selected = $derived(selection?.rev === view.rev ? selection.cardId : null);

  function tap(card: EngineCard) {
    if (!playable.has(card.id)) return;
    if (selected !== card.id) {
      selection = { cardId: card.id, rev: view.rev };
      return;
    }
    if (card.color === null) onWild(card.id);
    else client.play(card.id);
  }

  const hint = $derived.by(() => {
    if (!myTurn) return strings.table.waitFor(opponentName);
    if (view.phase === 'drawn') return strings.table.playOrKeep;
    const color = strings.colors[view.activeColor];
    const face = view.topCard?.face;
    if (face?.kind === 'number') return strings.table.matchNumber(color, face.value);
    if (face && face.kind !== 'wild' && face.kind !== 'wild4') {
      return strings.table.matchSymbol(color, strings.cards.faces[face.kind]);
    }
    return strings.table.matchColor(color);
  });
</script>

<main class="screen table">
  <header>
    <div class={['avatar', { 'second-seat': opponent === 1 }]} aria-hidden="true">
      {opponentName.charAt(0).toUpperCase()}
    </div>
    <div class="opponent">
      <div class="name">{opponentName}</div>
      <div>{strings.table.cardCount(view.opponentCount)}</div>
    </div>
    <button
      class="icon-button"
      aria-label={strings.table.openMenu}
      onclick={() => menu.showModal()}
    >
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
        <path
          d="M3 6 H19 M3 11 H19 M3 16 H19"
          stroke="currentColor"
          stroke-width="3"
          stroke-linecap="round"
        />
      </svg>
    </button>
  </header>

  <div class="opponent-cards" aria-hidden="true">
    {#each opponentBacks as index (index)}
      <Card suit="back" width={40} />
    {/each}
  </div>

  <div class="center">
    <div class="board">
      <div
        class="color-field"
        style:background="var(--{view.activeColor})"
        aria-hidden="true"
      ></div>
      <button
        class="deck"
        aria-label={strings.table.drawFromDeck}
        disabled={!canDraw}
        onclick={() => client.decide('draw')}
      >
        <Card suit="back" width={112} />
      </button>
      {#if view.topCard}
        <div class="discard" role="img" aria-label={strings.table.topCard(cardLabel(view.topCard))}>
          <Card {...cardProps(view.topCard)} width={124} />
        </div>
      {/if}
      <div class="deck-count">{strings.table.deckLeft(view.drawCount)}</div>
    </div>
  </div>

  <div class="status">
    <div aria-live="polite">
      <div class="turn">{myTurn ? strings.table.yourTurn : strings.table.turnOf(opponentName)}</div>
      <div class="hint">{hint}</div>
    </div>
    {#if timer.value !== null}
      <div class="timer" role="img" aria-label={strings.table.timeLeft(timer.value)}>
        <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
          <circle
            cx="28"
            cy="28"
            r="23"
            fill="var(--white)"
            stroke="var(--white)"
            stroke-width="8"
          />
          <circle
            cx="28"
            cy="28"
            r="23"
            fill="none"
            stroke="var(--ink)"
            stroke-width="8"
            stroke-dasharray="{(ringLength * timer.value) / view.rules.timer} {ringLength}"
            stroke-linecap="round"
            transform="rotate(-90 28 28)"
          />
        </svg>
        <span>{timer.value}</span>
      </div>
    {/if}
  </div>

  <p class="error" aria-live="assertive">{client.error ? strings.errors[client.error] : ''}</p>

  <div class="hand" role="group" aria-label={strings.table.yourHand}>
    {#each view.hand as card (card.id)}
      <button
        class={['card', { playable: playable.has(card.id), selected: selected === card.id }]}
        aria-label={cardLabel(card)}
        aria-pressed={selected === card.id}
        aria-disabled={!playable.has(card.id)}
        onclick={() => tap(card)}
      >
        <Card {...cardProps(card)} width={82} />
      </button>
    {/each}
  </div>

  <div class="actions">
    {#if myTurn && view.phase === 'drawn'}
      <button class="button" onclick={() => client.decide('keep')}>{strings.table.keep}</button>
    {:else}
      <button class="button" disabled={!canDraw} onclick={() => client.decide('draw')}>
        {strings.table.draw}
      </button>
    {/if}
    {#if view.catchable === opponent}
      <button class="button catch" onclick={() => client.signal('catch')}>
        {strings.table.catch(opponentName)}
      </button>
    {:else}
      <button class="button button-outline" onclick={() => client.signal('call')}>
        {strings.table.call}
      </button>
    {/if}
  </div>

  <dialog bind:this={menu} aria-label={strings.menu.title}>
    <button class="button-primary" onclick={() => menu.close()}>{strings.menu.resume}</button>
    <button class="button button-outline" onclick={onExit}>{strings.menu.leave}</button>
  </dialog>
</main>

<style>
  .table {
    padding: 24px 0;
  }

  header {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 0 20px;
  }

  .avatar {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 48px;
    height: 48px;
    border-radius: 24px;
    background: var(--laut);
    color: var(--white);
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 24px;
  }

  .avatar.second-seat {
    background: var(--koral);
    color: var(--ink);
  }

  .opponent {
    flex: 1 1 auto;
    font-size: 14px;
    line-height: 20px;
  }

  .name {
    font-family: var(--font-heading);
    font-weight: 700;
    font-size: 20px;
    line-height: 24px;
  }

  .opponent-cards {
    display: flex;
    justify-content: center;
    gap: 6px;
    margin-top: 20px;
  }

  .center {
    display: flex;
    flex: 1;
    align-items: center;
    min-height: 270px;
  }

  .board {
    position: relative;
    width: 390px;
    height: 250px;
    margin: 0 auto;
  }

  .color-field {
    position: absolute;
    left: 140px;
    top: 0;
    width: 260px;
    height: 260px;
    border-radius: 28px;
    rotate: -8deg;
    transition: background-color var(--motion-color);
  }

  .deck {
    position: absolute;
    left: 34px;
    top: 46px;
    padding: 0;
    border: 0;
    background: transparent;
    rotate: -5deg;
  }

  .deck:disabled {
    cursor: default;
  }

  .discard {
    position: absolute;
    left: 212px;
    top: 30px;
    border: 5px solid var(--white);
    border-radius: 24px;
    rotate: 5deg;
  }

  .deck-count {
    position: absolute;
    left: 34px;
    top: 222px;
    font-weight: 600;
    font-size: 14px;
    line-height: 20px;
  }

  .status {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 0 20px;
  }

  .turn {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 32px;
    line-height: 36px;
  }

  .hint {
    font-size: 15px;
    line-height: 20px;
  }

  .timer {
    position: relative;
    flex: none;
    width: 56px;
    height: 56px;
  }

  .timer span {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 18px;
  }

  .error {
    min-height: 20px;
    padding: 0 20px;
    font-weight: 600;
    font-size: 14px;
    line-height: 20px;
  }

  /* Cards overlap so at least 44 px of each stays visible; more than 7 scroll sideways. */
  .hand {
    display: flex;
    justify-content: safe center;
    height: 176px;
    padding: 10px 20px 0;
    overflow-x: auto;
    overflow-y: hidden;
  }

  .card {
    flex: none;
    align-self: flex-start;
    margin-left: -46px;
    padding: 0;
    border: 4px solid var(--table);
    border-radius: 16px;
    background: transparent;
    translate: 0 32px;
    transition: translate 150ms;
  }

  .card:first-child {
    margin-left: 0;
  }

  .card.playable {
    border-color: var(--white);
    translate: 0 4px;
  }

  .card.selected {
    border-color: var(--ink);
    translate: 0 -10px;
  }

  .card[aria-disabled='true'] {
    cursor: default;
  }

  .actions {
    display: flex;
    gap: 12px;
    padding: 0 20px;
  }

  .actions button {
    flex: 1 1 0;
  }

  .catch {
    background: var(--koral);
  }

  dialog {
    width: min(350px, calc(100% - 40px));
    border: 0;
    border-radius: 28px;
    padding: 20px;
    background: var(--table);
  }

  dialog[open] {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  dialog::backdrop {
    background: rgb(35 18 58 / 50%);
  }
</style>
