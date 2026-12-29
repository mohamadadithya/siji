<script lang="ts">
  import { playableCardIds, type Card as EngineCard, type PlayerView } from '@siji/engine';
  import { MediaQuery } from 'svelte/reactivity';
  import { fade } from 'svelte/transition';
  import Card from '../cards/Card.svelte';
  import { cardLabel, cardProps } from '../cards/fromEngine';
  import { secondsLeft } from '../lib/countdown.svelte';
  import type { GameClient } from '../lib/game-client.svelte';
  import { drawCard, growColor, motion, receiveCard, sendCard } from '../lib/motion';
  import { setSound, sound } from '../lib/sound.svelte';
  import { strings } from '../strings';

  let {
    view,
    client,
    opponentName,
    onWild,
    onHelp,
    onExit,
  }: {
    view: PlayerView;
    client: GameClient;
    opponentName: string;
    onWild: (cardId: string) => void;
    onHelp: () => void;
    onExit: () => void;
  } = $props();

  const ringLength = 145; // circumference of the timer ring, r = 23
  const wide = new MediaQuery('(min-width: 900px) and (min-height: 600px)');
  const size = $derived(
    wide.current
      ? { back: 60, deck: 150, top: 160, hand: 124 }
      : { back: 40, deck: 112, top: 124, hand: 82 },
  );
  const opponent = $derived(view.seat === 0 ? 1 : 0);
  const myTurn = $derived(view.turn === view.seat);
  const canDraw = $derived(myTurn && view.phase === 'turn');
  const canKeep = $derived(myTurn && view.phase === 'drawn');
  const playable = $derived(new Set(playableCardIds(view)));
  const opponentBacks = $derived(
    Array.from({ length: Math.min(view.opponentCount, 7) }, (_, i) => i),
  );
  const timer = secondsLeft(() => client.deadline);
  const calledBy = $derived(client.events.find((event) => event.type === 'called')?.seat);
  let menu: HTMLDialogElement;
  let hand: HTMLDivElement;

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

  // New cards in the hand arrive one after another. The ids seen before are kept outside the
  // reactive graph so only the latest update counts as new.
  let seenIds: string[] | null = null;
  const arrivals = $derived.by(() => {
    const ids = view.hand.map((card) => card.id);
    const fresh = seenIds ? ids.filter((id) => !seenIds?.includes(id)) : [];
    seenIds = ids;
    return fresh;
  });

  function leftAction() {
    if (canKeep) client.decide('keep');
    else if (canDraw) client.decide('draw');
  }

  function rightAction() {
    client.signal(view.catchable === opponent ? 'catch' : 'call');
  }

  // Arrows choose among the playable cards, Enter plays, D draws or keeps, S says Siji.
  function shortcut(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey || menu.open) return;
    const target = event.target as HTMLElement;
    if (target.closest('input, textarea, button, a') && event.key === 'Enter') return;
    const key = event.key.toLowerCase();
    if (key === 'arrowleft' || key === 'arrowright') {
      event.preventDefault();
      moveSelection(key === 'arrowright' ? 1 : -1);
    } else if (key === 'enter') {
      const card = view.hand.find((c) => c.id === selected);
      if (card) tap(card);
    } else if (key === 'd') {
      leftAction();
    } else if (key === 's') {
      rightAction();
    }
  }

  function moveSelection(step: 1 | -1) {
    const choices = view.hand.filter((card) => playable.has(card.id));
    if (choices.length === 0) return;
    const current = choices.findIndex((card) => card.id === selected);
    const next = current === -1 && step === -1 ? choices.length - 1 : current + step;
    const card = choices[(next + choices.length) % choices.length];
    if (!card) return;
    selection = { cardId: card.id, rev: view.rev };
    hand.querySelector<HTMLElement>(`[data-card="${card.id}"]`)?.focus();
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

<svelte:window onkeydown={shortcut} />

<main class={['screen table', { shake: client.cues.includes('hit') }]} style:--hit="{motion.hit}ms">
  <header>
    <div class={['avatar', { 'second-seat': opponent === 1 }]} aria-hidden="true">
      {opponentName.charAt(0).toUpperCase()}
    </div>
    <div class="opponent">
      <div class={['name', { pulse: calledBy === opponent }]}>{opponentName}</div>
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
      <Card suit="back" width={size.back} />
    {/each}
  </div>

  <div class="center">
    <div class="board">
      {#key view.activeColor}
        <div
          class="color-field"
          style:background="var(--{view.activeColor})"
          aria-hidden="true"
          in:growColor
        ></div>
      {/key}
      <button
        class="deck"
        aria-label={strings.table.drawFromDeck}
        disabled={!canDraw}
        onclick={() => client.decide('draw')}
      >
        <Card suit="back" width={size.deck} />
      </button>
      {#if view.topCard}
        {#key view.topCard.id}
          <div
            class="discard"
            role="img"
            aria-label={strings.table.topCard(cardLabel(view.topCard))}
            in:receiveCard={{ key: view.topCard.id }}
            out:fade={{ duration: motion.play }}
          >
            <Card {...cardProps(view.topCard)} width={size.top} />
          </div>
        {/key}
      {/if}
      <div class="deck-count">{strings.table.deckLeft(view.drawCount)}</div>
    </div>
  </div>

  <div class="bottom">
    <div class="status">
      <div class="message" aria-live="polite">
        <div class="turn">
          {myTurn ? strings.table.yourTurn : strings.table.turnOf(opponentName)}
        </div>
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
      <p class="error" aria-live="assertive">
        {client.error ? strings.errors[client.error] : ''}
      </p>
    </div>

    <div class="hand" role="group" aria-label={strings.table.yourHand} bind:this={hand}>
      {#each view.hand as card (card.id)}
        <button
          class={['card', { playable: playable.has(card.id), selected: selected === card.id }]}
          data-card={card.id}
          aria-label={cardLabel(card)}
          aria-pressed={selected === card.id}
          aria-disabled={!playable.has(card.id)}
          onclick={() => tap(card)}
          in:drawCard={{ order: Math.max(0, arrivals.indexOf(card.id)) }}
          out:sendCard={{ key: card.id }}
        >
          <Card {...cardProps(card)} width={size.hand} />
        </button>
      {/each}
    </div>

    <div class="actions">
      <button
        class="button"
        disabled={!canDraw && !canKeep}
        aria-keyshortcuts="D"
        onclick={leftAction}
      >
        {canKeep ? strings.table.keep : strings.table.draw}<span class="key">(D)</span>
      </button>
      {#if view.catchable === opponent}
        <button class="button catch" aria-keyshortcuts="S" onclick={rightAction}>
          {strings.table.catch(opponentName)}<span class="key">(S)</span>
        </button>
      {:else}
        <button
          class={['button button-outline', { pulse: calledBy === view.seat }]}
          aria-keyshortcuts="S"
          onclick={rightAction}
        >
          {strings.table.call}<span class="key">(S)</span>
        </button>
      {/if}
      <p class="keyboard-hint">{strings.table.keyboardHint}</p>
    </div>
  </div>

  <dialog bind:this={menu} aria-label={strings.menu.title}>
    <button class="button-primary" onclick={() => menu.close()}>{strings.menu.resume}</button>
    <button
      class="button"
      onclick={() => {
        menu.close();
        onHelp();
      }}
    >
      {strings.menu.howToPlay}
    </button>
    <button
      class="button sound"
      role="switch"
      aria-checked={sound.on}
      onclick={() => setSound(!sound.on)}
    >
      <span>{strings.menu.sound}</span>
      <span class="toggle"><span></span></span>
    </button>
    <button class="button button-outline" onclick={onExit}>{strings.menu.leave}</button>
  </dialog>
</main>

<style>
  .table {
    padding: 24px 0;
  }

  .shake {
    animation: shake var(--hit) ease-out;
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
    transform-origin: left center;
  }

  .pulse {
    animation: pop var(--hit) ease-out;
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

  .bottom {
    display: flex;
    flex-direction: column;
  }

  .status {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0 12px;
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
    flex-basis: 100%;
    min-height: 20px;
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
    flex-wrap: wrap;
    gap: 12px;
    padding: 0 20px;
  }

  .actions .button {
    flex: 1 1 0;
  }

  .catch {
    background: var(--koral);
  }

  .key,
  .keyboard-hint {
    display: none;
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

  .sound {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 16px 0 20px;
  }

  .toggle {
    display: flex;
    width: 56px;
    height: 34px;
    padding: 4px;
    border-radius: 17px;
    background: var(--ink-muted);
  }

  .toggle span {
    width: 26px;
    height: 26px;
    border-radius: 13px;
    background: var(--white);
  }

  [aria-checked='true'] .toggle {
    justify-content: flex-end;
    background: var(--card-back);
  }

  /* Laptop: the same table, wider. Status, hand and buttons share the bottom row. */
  @media (min-width: 900px) and (min-height: 600px) {
    .table {
      max-width: none;
      padding: 32px 40px;
    }

    header {
      padding: 0;
    }

    .avatar {
      width: 56px;
      height: 56px;
      border-radius: 28px;
      font-size: 28px;
    }

    .opponent {
      font-size: 16px;
      line-height: 22px;
    }

    .name {
      font-size: 24px;
      line-height: 28px;
    }

    .icon-button {
      width: 56px;
      height: 56px;
      border-radius: 18px;
    }

    .opponent-cards {
      position: absolute;
      top: 32px;
      left: 50%;
      gap: 8px;
      margin: 0;
      translate: -50% 0;
    }

    .board {
      width: 520px;
      height: 330px;
    }

    .color-field {
      left: 184px;
      width: 320px;
      height: 300px;
      border-radius: 36px;
      rotate: -6deg;
    }

    .deck {
      left: 0;
      top: 36px;
      rotate: -4deg;
    }

    .discard {
      left: 260px;
      top: 26px;
      border-radius: 28px;
      rotate: 4deg;
    }

    .deck-count {
      left: 0;
      top: 300px;
    }

    .bottom {
      flex-direction: row;
      align-items: flex-end;
      gap: 24px;
    }

    .status {
      flex: 0 0 200px;
      align-self: center;
      padding: 0;
    }

    .turn {
      font-size: 40px;
      line-height: 44px;
    }

    .hint {
      font-size: 16px;
      line-height: 23px;
    }

    .hand {
      flex: 1 1 auto;
      height: 230px;
      padding: 20px 0 0;
    }

    .card {
      margin-left: -34px;
      border-width: 5px;
      border-radius: 24px;
      translate: 0 24px;
    }

    .card.playable {
      translate: 0 0;
    }

    .card.selected {
      translate: 0 -16px;
    }

    .actions {
      flex: 0 0 200px;
      flex-direction: column;
      padding: 0;
    }

    .actions .button {
      flex: none;
    }

    .key {
      display: inline;
      margin-left: 0.25em;
    }

    .keyboard-hint {
      display: block;
      font-size: 15px;
      line-height: 20px;
    }
  }
</style>
