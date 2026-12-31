<script lang="ts">
  import {
    canMakeOne,
    homeSteps,
    inCart,
    leavesWith,
    pawnsLeft,
    raceMoves,
    stepsLeft,
    type PlayerView,
    type Race,
    type Seat,
  } from '@siji/engine';
  import type { Snippet } from 'svelte';
  import type { GameClient } from '../lib/game-client.svelte';
  import { onlyMove } from '../lib/race';
  import { playCues, shoutSiji } from '../lib/sound.svelte';
  import { shortcutKey } from '../lib/table';
  import { strings } from '../strings';
  import Icon from './Icon.svelte';
  import RaceBoard from './RaceBoard.svelte';
  import RollingDie from './RollingDie.svelte';
  import TableCenter from './TableCenter.svelte';
  import TableFrame from './TableFrame.svelte';
  import TableNews from './TableNews.svelte';
  import TurnStatus from './TurnStatus.svelte';

  // The table of Siji-do: tap the die to roll it, then a pawn. Everything is open, so on one
  // device the phone stays in the middle and shows the player on turn.
  let {
    view,
    race,
    client,
    oneDevice,
    chat,
    onHelp,
    onExit,
  }: {
    view: PlayerView;
    race: Race;
    client: GameClient;
    oneDevice: boolean;
    chat?: Snippet;
    onHelp: () => void;
    onExit: () => void;
  } = $props();

  const text = strings.racing;
  const myTurn = $derived(view.turn === view.seat && view.phase === 'turn');
  // Everything waits for the pawns to arrive and the die to land.
  let walking = $state(false);
  let rolling = $state(false);
  const { die } = $derived(race);
  const canRoll = $derived(myTurn && die === null && !walking && !rolling);
  const canMove = $derived(myTurn && die !== null && !walking && !rolling);
  const pawns = $derived(race.pawns[view.seat] ?? []);
  const moves = $derived(canMove ? raceMoves(race, view.seat) : []);
  const canShout = $derived(canMove && canMakeOne(race, view.seat));

  // Without a choice the pawn goes by itself, unless "Siji!" could still change the die.
  const lonely = $derived(canShout ? null : onlyMove(race, view.seat, moves));
  const thinkTime = 700;
  $effect(() => {
    if (!lonely) return;
    const { pawn } = lonely;
    const timer = setTimeout(() => client.movePawn(pawn), thinkTime);
    return () => clearTimeout(timer);
  });

  function roll() {
    if (canRoll) client.roll();
  }

  function shout() {
    if (!canShout) return;
    shoutSiji();
    client.makeOne();
  }

  function move(pawn: number) {
    if (moves.some((one) => one.pawn === pawn)) client.movePawn(pawn);
  }

  const hint = $derived.by(() => {
    if (rolling) return text.rolling;
    if (!myTurn) return strings.table.waitFor(client.nameOf(view.turn));
    if (die === null) {
      const { rolled } = client;
      const again = rolled?.seat === view.seat && rolled.die === leavesWith;
      return again ? text.rollAgain : text.rollFirst;
    }
    return lonely ? text.movesAlone(die) : text.pickPawn(die);
  });
  // A roll that moves nothing has already passed the turn on while the die still tumbles.
  const title = $derived.by(() => {
    const seat = (rolling ? client.rolled?.seat : undefined) ?? view.turn;
    if (seat === view.seat && !oneDevice) return strings.table.yourTurn;
    return strings.table.turnOf(client.nameOf(seat));
  });

  const detail = (seat: Seat) => {
    const home = (race.pawns[seat] ?? []).length - pawnsLeft(race, seat);
    return {
      short: String(home),
      label: text.homeCount(home),
      extra: text.stepsLeft(stepsLeft(race, seat)),
    };
  };

  // What a pawn does with the die, or where it is.
  function labelOf(pawn: number) {
    const steps = pawns[pawn]?.steps ?? inCart;
    const left = homeSteps(race) - steps;
    if (left <= 0) return text.pawnHome(pawn + 1);
    const place = steps === inCart ? text.inCart : text.stepsLeft(left);
    const does = whatItDoes(pawn, steps, left);
    return text.pawn(pawn + 1, does ? `${place}, ${does}` : place);
  }
  function whatItDoes(pawn: number, steps: number, left: number) {
    const chosen = moves.find((one) => one.pawn === pawn);
    if (!chosen || die === null) return null;
    const names = [...new Set(chosen.kicks.map(({ seat }) => client.nameOf(seat)))];
    if (names.length > 0) return text.kickWho(strings.joinNames(names));
    if (steps === inCart) return text.leave;
    return die >= left ? text.goHome : text.ahead(die);
  }

  function shortcut(event: KeyboardEvent) {
    const key = shortcutKey(event);
    if (key === null || event.repeat) return;
    if (key === 'd') return roll();
    if (key === 's') return shout();
    if (['1', '2', '3', '4'].includes(key)) move(Number(key) - 1);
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
  beside
>
  <TableCenter {view} {client} clockOnEdge>
    <div class="place">
      <RaceBoard
        {race}
        nameOf={(seat) => client.nameOf(seat)}
        seat={view.seat}
        {moves}
        {labelOf}
        onPawn={move}
        onCue={(cue) => playCues([cue])}
        bind:walking
      />
      <TableNews {view} {client} stamp={() => null} waits={rolling} />
    </div>
  </TableCenter>

  {#snippet bottom()}
    <TurnStatus {view} {client} {hint} {title} />
    <div class="actions">
      <div class="die">
        <RollingDie
          rolled={client.rolled}
          used={die === null}
          {canRoll}
          onRoll={roll}
          bind:rolling
        />
      </div>
      <button
        class="button shout"
        disabled={!canShout}
        aria-label={canShout && die !== null ? text.shout(die) : undefined}
        aria-keyshortcuts="S"
        onclick={shout}
      >
        <Icon name="call" />
        {strings.table.call}<span class="key">(S)</span>
      </button>
      <p class="keyboard-hint">{text.keyboardHint}</p>
    </div>
  {/snippet}
</TableFrame>

<style>
  .place {
    position: absolute;
    inset: 20px 8px;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    padding: 14px 20px 0;
  }

  .actions .button {
    flex: 1 1 0;
    padding: 0 6px;
  }

  .die {
    display: flex;
    flex: 1 1 0;
    justify-content: center;
  }

  .shout {
    background: var(--koral);
    color: var(--ink);
  }

  .key,
  .keyboard-hint {
    display: none;
  }

  @media (max-height: 599px) {
    .place {
      inset: 16px 8px;
    }

    .actions {
      padding-top: 6px;
    }
  }

  @media (min-width: 900px) and (min-height: 600px) {
    .place {
      inset: 32px 20px;
    }

    .actions {
      padding: 0;
    }

    .key {
      display: inline;
    }

    .keyboard-hint {
      display: block;
      flex-basis: 100%;
      font-size: 15px;
      line-height: 20px;
    }
  }
</style>
