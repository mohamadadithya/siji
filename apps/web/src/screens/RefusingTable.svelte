<script lang="ts">
  import { effectOf, type Plate, type PlayerView, type Seat } from '@siji/engine';
  import type { Snippet } from 'svelte';
  import { cardLabel } from '../cards/fromEngine';
  import { fullnessOf, signed } from '../lib/dishes';
  import type { GameClient } from '../lib/game-client.svelte';
  import { shoutSiji } from '../lib/sound.svelte';
  import { shortcutKey, wide } from '../lib/table';
  import { strings } from '../strings';
  import Dishes from './Dishes.svelte';
  import Icon from './Icon.svelte';
  import Plates from './Plates.svelte';
  import ScrollFade from './ScrollFade.svelte';
  import TableCenter from './TableCenter.svelte';
  import TableFrame from './TableFrame.svelte';
  import TableNews from './TableNews.svelte';
  import TurnStatus from './TurnStatus.svelte';

  // The table of Siji Nolak: take one of two plates, or pay a tea to refuse. Everything is open,
  // so on one device the phone stays in the middle and shows the player on turn.
  let {
    view,
    client,
    oneDevice,
    chat,
    onHelp,
    onExit,
  }: {
    view: PlayerView;
    client: GameClient;
    oneDevice: boolean;
    chat?: Snippet;
    onHelp: () => void;
    onExit: () => void;
  } = $props();

  const text = strings.refusing;
  const myTurn = $derived(view.turn === view.seat);
  const mine = $derived(view.taken[view.seat] ?? []);
  const myTea = $derived(view.tea[view.seat] ?? 0);
  const canRefuse = $derived(myTurn && !view.forced && myTea > 0);
  const shouted = $derived(view.shouted[view.seat] ?? false);
  const canShout = $derived(myTurn && !shouted);
  const seats = $derived(view.taken.map((_, seat) => seat as Seat));
  const players = $derived(seats.filter((seat) => !view.out[seat]));

  // What is left of the board for a card, after the effect and the buttons below it.
  let boardHeight = $state(0);
  const cardWidth = $derived(
    wide.current ? 116 : Math.round(Math.min(104, Math.max(36, (boardHeight - 88) / 1.45))),
  );

  // The next plate, and on one device the next player, comes up under the finger. So a second
  // tap right after a move does nothing.
  const settleTime = 400;
  let settledAt = 0;
  $effect(() => {
    void view.rev;
    settledAt = Date.now() + settleTime;
  });
  const settled = () => Date.now() >= settledAt;

  function take({ card }: Plate) {
    if (myTurn && settled()) client.take(card.id);
  }

  function refuse({ card }: Plate) {
    if (canRefuse && settled()) client.refuse(card.id);
  }

  function shout() {
    if (!canShout || !settled()) return;
    shoutSiji();
    client.force();
  }

  const hint = $derived.by(() => {
    if (!myTurn) {
      const name = client.nameOf(view.turn);
      return view.forced ? text.forcedOther(name) : strings.table.waitFor(name);
    }
    if (view.forced) return shouted ? text.forced : text.forcedAnswer;
    if (myTea === 0) return shouted ? text.noTea : text.noTeaShout;
    return text.choose;
  });
  const title = $derived(oneDevice ? strings.table.turnOf(client.nameOf(view.turn)) : undefined);

  const detail = (seat: Seat) => {
    const full = fullnessOf(view, seat);
    return {
      short: String(full).replace('-', '−'),
      label: text.full(full),
      extra: text.tea(view.tea[seat] ?? 0),
    };
  };

  const effectText = (plate: Plate) => signed(effectOf(mine, plate));

  let everyone: HTMLDialogElement;
  const takeKeys = ['1', '2'];
  const refuseKeys = ['q', 'w'];
  function shortcut(event: KeyboardEvent) {
    const key = shortcutKey(event);
    if (key === null || event.repeat) return;
    if (key === 's') return shout();
    const taken = view.plates[takeKeys.indexOf(key)];
    if (taken) return take(taken);
    const refused = view.plates[refuseKeys.indexOf(key)];
    if (refused) refuse(refused);
  }
</script>

<svelte:window onkeydown={shortcut} />

<TableFrame
  {view}
  {client}
  color="var(--room)"
  {chat}
  {onHelp}
  {onExit}
  {detail}
  everyone={oneDevice}
>
  <TableCenter {view} {client} clockOnEdge>
    <div class="board" bind:clientHeight={boardHeight}>
      <span class="deck" role="img" aria-label={strings.table.deckLeft(view.drawCount)}>
        {text.deck(view.drawCount)}
      </span>
      <Plates plates={view.plates} width={cardWidth}>
        {#snippet below(plate: Plate, index: number)}
          <span class="effect">{text.full(effectText(plate))}</span>
          <div class="choices">
            <button
              class="button take"
              disabled={!myTurn}
              aria-label={text.takePlate(cardLabel(plate.card), plate.tea, effectText(plate))}
              aria-keyshortcuts={takeKeys[index]}
              onclick={() => take(plate)}
            >
              {text.take}
            </button>
            <button
              class="button"
              disabled={!canRefuse}
              aria-label={text.refusePlate(cardLabel(plate.card))}
              aria-keyshortcuts={refuseKeys[index]?.toUpperCase()}
              onclick={() => refuse(plate)}
            >
              {text.refuse}
            </button>
          </div>
        {/snippet}
      </Plates>
      <TableNews {view} {client} stamp={() => null} />
    </div>
  </TableCenter>

  {#snippet bottom()}
    <TurnStatus {view} {client} {hint} {title} hintLines={2} />
    <section class="mine" aria-label={text.yourDishes}>
      <p>
        <strong>{text.full(fullnessOf(view, view.seat))}</strong> · {text.tea(myTea)}
      </p>
      <ScrollFade>
        <div class="row"><Dishes cards={mine} width={wide.current ? 68 : 40} /></div>
      </ScrollFade>
    </section>
    <div class="actions">
      <button class="button shout" disabled={!canShout} aria-keyshortcuts="S" onclick={shout}>
        <Icon name="call" />
        {shouted ? text.shoutedButton : strings.table.call}<span class="key">(S)</span>
      </button>
      <button class="button" onclick={() => everyone.showModal()}>
        <Icon name="eye" />
        {text.everyone}
      </button>
      <p class="keyboard-hint">{text.keyboardHint}</p>
    </div>
  {/snippet}
</TableFrame>

<dialog bind:this={everyone} aria-label={text.everyone}>
  <ScrollFade direction="vertical">
    <div class="list">
      {#each players as seat (seat)}
        <section>
          <h2>{client.nameOf(seat)}</h2>
          <p>
            {text.full(fullnessOf(view, seat))} · {text.tea(view.tea[seat] ?? 0)} ·
            {view.shouted[seat] ? text.shouted : text.canShout}
          </p>
          <Dishes cards={view.taken[seat] ?? []} width={44} wrap />
        </section>
      {/each}
    </div>
  </ScrollFade>
  <button class="button-primary" onclick={() => everyone.close()}>{text.close}</button>
</dialog>

<style>
  .board {
    position: absolute;
    inset: 14px 8px;
    display: flex;
    align-items: center;
  }

  .deck {
    position: absolute;
    top: 2px;
    left: 50%;
    z-index: 1;
    translate: -50% 0;
    padding: 1px 8px;
    border: 2px solid var(--ink);
    border-radius: 6px;
    background: var(--white);
    color: var(--ink);
    font-weight: 700;
    font-size: 14px;
    line-height: 20px;
    white-space: nowrap;
  }

  .effect {
    color: var(--ink);
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 18px;
    line-height: 20px;
    white-space: nowrap;
  }

  .choices {
    display: flex;
    gap: 8px;
    width: 100%;
  }

  .choices .button {
    flex: 1 1 0;
    min-width: 0;
    min-height: 44px;
    padding: 0;
    font-size: 18px;
  }

  .take {
    background: var(--kunyit);
    color: var(--ink);
  }

  .mine {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    padding: 0 20px 14px;
  }

  .mine p {
    font-size: 15px;
    line-height: 20px;
  }

  .row {
    min-height: 58px;
    padding: 2px;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    padding: 0 20px;
  }

  .actions .button {
    flex: 1 1 0;
    padding: 0 6px;
    font-size: 18px;
  }

  .shout {
    background: var(--koral);
    color: var(--ink);
  }

  .key,
  .keyboard-hint {
    display: none;
  }

  dialog {
    flex-direction: column;
    gap: 12px;
    width: min(420px, calc(100% - 24px));
    max-height: calc(100dvh - 40px);
    padding: 16px;
    border: 5px solid var(--wood-dark);
    border-radius: 20px;
    background: var(--cloth);
    color: var(--ink);
  }

  dialog[open] {
    display: flex;
  }

  dialog .button-primary {
    flex: none;
  }

  .list {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 2px;
  }

  .list section {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 20px;
    line-height: 24px;
  }

  .list p {
    font-size: 14px;
    line-height: 20px;
  }

  @media (max-height: 599px) {
    .board {
      inset: 10px 8px;
    }

    .mine {
      padding-bottom: 6px;
    }
  }

  @media (min-width: 900px) and (min-height: 600px) {
    .board {
      position: relative;
      inset: auto;
      justify-content: center;
      width: 100%;
      height: 320px;
    }

    .deck {
      top: 24px;
      left: 40px;
      translate: none;
    }

    .mine {
      flex: 1 1 0;
      padding: 0;
    }

    .row {
      min-height: 103px;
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
    }

    .keyboard-hint {
      display: block;
      font-size: 15px;
      line-height: 20px;
    }
  }
</style>
