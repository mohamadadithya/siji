<script lang="ts">
  import {
    buildingCost,
    marketMoves,
    ownedInGroup,
    rentFor,
    rentOf,
    loanStep,
    pawnPrice,
    redeemPrice,
    propertyAt,
    properties,
    type Action,
    type Market,
    type PlayerView,
    type Seat,
  } from '@siji/engine';
  import type { Snippet } from 'svelte';
  import { flash } from '../lib/flash.svelte';
  import type { GameClient } from '../lib/game-client.svelte';
  import { coinChanges, propertyName, wealthOf } from '../lib/market';
  import { marketStage } from '../lib/market-stage.svelte';
  import { motion } from '../lib/motion';
  import { playCues, shoutSiji } from '../lib/sound.svelte';
  import { shortcutKey } from '../lib/table';
  import { strings } from '../strings';
  import Bank from './Bank.svelte';
  import BuildPicker from './BuildPicker.svelte';
  import Certificate from './Certificate.svelte';
  import CoinChange from './CoinChange.svelte';
  import Icon from './Icon.svelte';
  import Ledger from './Ledger.svelte';
  import MarketBoard from './MarketBoard.svelte';
  import MarketNews from './MarketNews.svelte';
  import MarketRoll from './MarketRoll.svelte';
  import SwapTerms from './SwapTerms.svelte';
  import TableCenter from './TableCenter.svelte';
  import TableFrame from './TableFrame.svelte';
  import TableNews from './TableNews.svelte';
  import TumblingDice from './TumblingDice.svelte';
  import TurnStatus from './TurnStatus.svelte';

  // The table of Siji Juragan. The middle of the board tells what there is to decide, and the
  // buttons for it are below, in reach of the thumb. What a player can do with a cell shows once
  // they tap it. Everything is open, so on one device the
  // phone stays in the middle and shows the player on turn.
  let {
    view,
    market,
    client,
    oneDevice,
    chat,
    onHelp,
    onExit,
  }: {
    view: PlayerView;
    market: Market;
    client: GameClient;
    oneDevice: boolean;
    chat?: Snippet;
    onHelp: () => void;
    onExit: () => void;
  } = $props();

  const text = strings.trading;
  let ledger: Ledger;
  let bank: Bank;
  let buildPicker: BuildPicker;
  // Everything waits for the dice to land and the pawn to arrive.
  const stage = marketStage(
    () => ({ market, events: client.events }),
    (cue) => playCues([cue]),
  );
  const busy = $derived(stage.frame !== null);
  const deciding = $derived(!busy && view.turn === view.seat);
  const phase = $derived(deciding ? view.phase : null);
  const moves = $derived(deciding ? marketMoves(market, view.phase, view.seat) : []);
  const coins = $derived(market.coins[view.seat] ?? 0);
  // Around one phone "you" would be someone else every turn.
  const who = (seat: Seat) => (seat === view.seat && !oneDevice ? text.you : client.nameOf(seat));

  // The next decision often takes the place of the last, so the second tap of a double tap must
  // not answer it.
  const restTime = 400;
  let changedAt = 0;
  $effect.pre(() => {
    void view.rev;
    void busy;
    changedAt = Date.now();
  });
  const isShout = (move: Action) => move.type === 'payRent' && move.siji;
  function act(move: Action) {
    if (Date.now() - changedAt < restTime) return;
    if (isShout(move)) shoutSiji();
    bought = move.type === 'buy' ? here : null;
    client.trade(move);
  }

  // A cell to read about pops up, and so does the property the player has to decide about. They can
  // close that to see the board; the buttons are below it as well.
  let looked = $state.raw<number | null>(null);
  let isClosed = $state(false);
  const landing = $derived(phase === 'buy' || phase === 'rent' ? market.cells[view.seat] : null);
  const opened = $derived(looked ?? (isClosed ? null : (landing ?? null)));
  const moment = $derived(deciding ? view.rev : -1);
  let bought: number | null = null; // just now, so its certificate is handed over
  // It stays while others play, and makes way for a decision.
  $effect.pre(() => {
    void moment;
    looked = phase === 'closing' ? bought : null;
    bought = null;
    isClosed = false;
  });
  function close() {
    looked = null;
    isClosed = true;
  }
  // A swap in the making, dropped once the state moves on.
  type Draft = { rev: number; give: number | null; take: number | null };
  let draft = $state.raw<Draft | null>(null);
  const swap = $derived(draft?.rev === view.rev ? draft : null);

  const offers = $derived(moves.filter((move) => move.type === 'offerSwap'));
  const builds = $derived(moves.filter((move) => move.type === 'build'));
  const marked = $derived.by(() => {
    const spots = (list: number[]) => list.map((property) => properties[property]?.cell ?? 0);
    if (swap) {
      const takes = offers.filter(({ give }) => give === swap.give).map(({ take }) => take);
      return new Set(spots([...offers.map(({ give }) => give), ...takes]));
    }
    // The bank takes any property at any time; only a debt makes it the thing to do.
    const urgent = moves.filter(({ type }) => type === (phase === 'debt' ? 'pawn' : 'build'));
    return new Set(urgent.flatMap((move) => cellOf(move) ?? []));
  });
  const here = $derived(market.cells[view.seat] ?? 0);
  function cellOf(move: Action): number | null {
    if (!('property' in move)) return null;
    return properties[move.property]?.cell ?? null;
  }

  function pick(cell: number) {
    if (!swap) {
      looked = cell;
      return;
    }
    const property = propertyAt(cell);
    if (offers.some(({ give }) => give === property))
      draft = { ...swap, give: property, take: null };
    else if (marked.has(cell)) draft = { ...swap, take: property };
  }

  // What it costs is on the button itself, and what is left below it.
  function labelOf(move: Action): readonly string[] {
    const property = propertyAt(here);
    const rent = rentOf(market, property);
    switch (move.type) {
      case 'buy': {
        const price = properties[property]?.price ?? 0;
        return text.buy(price, coins - price);
      }
      case 'pass':
        return text.pass;
      case 'payRent':
        return move.siji ? text.payOne(rent) : text.pay(rent, coins - rent);
      case 'pawn':
        return text.pawn(pawnPrice(market, move.property));
      case 'redeem':
        return text.redeem(redeemPrice(market, move.property));
      case 'borrow':
        return text.borrow(loanStep);
      case 'repay':
        return text.repay(market.loans[view.seat] ?? 0);
      case 'build': {
        const level = market.properties[move.property]?.level ?? 0;
        const owned = ownedInGroup(market, view.seat, move.property);
        const next = rentFor(move.property, owned, level + 1);
        return text.build(
          text.stages[level + 1] ?? '',
          buildingCost(move.property, level + 1),
          next,
        );
      }
      default:
        return text.endTurn;
    }
  }
  // A loan is only among the choices when it is needed; otherwise the bank has a button of its own.
  const isShort = $derived(
    phase === 'debt' || (phase === 'buy' && !moves.some(({ type }) => type === 'buy')),
  );
  const shortage = $derived((properties[propertyAt(here)]?.price ?? 0) - coins);
  const isChoice = (move: Action) => {
    if (move.type === 'borrow') return isShort;
    return cellOf(move) === null && !['offerSwap', 'repay'].includes(move.type);
  };
  // The choices without a cell of their own; offers have their own button. "Siji!" goes first, and
  // so does the loan.
  const isFirst = (move: Action) => isShout(move) || move.type === 'borrow';
  const choices = $derived(
    moves.filter(isChoice).toSorted((one, other) => Number(isFirst(other)) - Number(isFirst(one))),
  );
  const choicesAt = $derived(
    opened === landing ? choices : moves.filter((move) => cellOf(move) === opened),
  );

  const hint = $derived.by(() => {
    const hints = text.hints;
    if (busy) return stage.frame?.kind === 'roll' ? strings.racing.rolling : hints.walking;
    if (view.out[view.seat]) return hints.bankrupt;
    if (view.phase === 'offer' && market.offer?.from === view.seat) {
      return hints.waitOffer(client.nameOf(view.turn));
    }
    const jailed = market.jailed[view.seat] ?? 0;
    switch (phase) {
      case 'turn':
        if (jailed > 0) return hints.jailed(jailed);
        return market.doubles > 0 ? hints.rollAgain : hints.roll;
      case 'debt':
        return hints.debt((market.debt?.amount ?? 0) - coins);
      case 'buy':
        return isShort ? hints.short(shortage) : hints.buy;
      case 'rent':
      case 'closing':
      case 'offer':
        return hints[phase];
      default:
        return strings.table.waitFor(client.nameOf(view.turn));
    }
  });
  // A roll may have passed the turn on already while the pawn still walks.
  const title = $derived.by(() => {
    const seat = stage.frame?.seat ?? view.turn;
    if (seat === view.seat && !oneDevice) return strings.table.yourTurn;
    return strings.table.turnOf(client.nameOf(seat));
  });

  // Coins change hands once the pawn is there, and then show for a moment what came or went.
  const changes = $derived(coinChanges(client.events));
  const justChanged = flash(
    () => view.rev,
    () => (busy || changes.size === 0 ? null : changes),
    motion.notice,
  );
  const detail = (seat: Seat) => {
    const wealth = wealthOf(market, seat);
    const onItsWay = busy ? (changes.get(seat) ?? 0) : 0;
    return {
      short: text.head(wealth.coins - onItsWay),
      label: text.head(wealth.coins - onItsWay),
      extra: text.worth(wealth.worth - onItsWay),
      shortExtra: text.headWorth(wealth.worth - onItsWay),
      shout: market.shouts[seat],
      change: justChanged.current?.value.get(seat),
    };
  };
  const mine = $derived(detail(view.seat));

  function shortcut(event: KeyboardEvent) {
    if (shortcutKey(event) === 'd' && !event.repeat && phase === 'turn') act({ type: 'roll' });
  }
</script>

<svelte:window onkeydown={shortcut} />

{#snippet button(label: string, onclick: () => void, isFirst = false)}
  <button class={['button', { first: isFirst }]} {onclick}>{label}</button>
{/snippet}

{#snippet choice(move: Action, index: number)}
  {const label = $derived(labelOf(move))}
  <button
    class={['button', { first: index === 0 && !['pass', 'endTurn', 'pawn'].includes(move.type) }]}
    onclick={() => act(move)}
  >
    {#if isShout(move)}<Icon name="call" />{/if}
    <span>
      {label[0]}
      {#if label[1]}<small>{label[1]}</small>{/if}
    </span>
  </button>
{/snippet}

{#snippet bankButton()}
  <button class="button bank" onclick={() => bank.open()}>
    <Icon name="bank" />
    {text.bank.name}
  </button>
{/snippet}

<!-- In reach of the thumb, three at most and the bank. The row stays when it is empty, so the board never moves. -->
{#snippet actions()}
  {#if busy || opened !== null}
    <!-- Nothing to decide while the pawn walks, and the buttons of a cell are with the cell. -->
  {:else if swap}
    {#if swap.give !== null && swap.take !== null}
      {const terms = $derived({ give: swap.give, take: swap.take })}
      {@render button(text.offer, () => act({ type: 'offerSwap', ...terms }), true)}
    {/if}
    {@render button(text.cancel, () => (draft = null))}
  {:else if phase === 'offer'}
    {@render button(text.accept, () => act({ type: 'answerSwap', accept: true }), true)}
    {@render button(text.decline, () => act({ type: 'answerSwap', accept: false }))}
  {:else if phase === 'turn'}
    <button class="button first" aria-keyshortcuts="D" onclick={() => act({ type: 'roll' })}>
      {strings.racing.roll}
    </button>
  {:else}
    {#if builds.length > 0}
      {@render button(text.buildButton, () => buildPicker.open(), true)}
    {/if}
    {#if phase === 'closing' && offers.length > 0}
      {@render button(text.swap, () => (draft = { rev: view.rev, give: null, take: null }))}
    {/if}
    {#each choices as move, index (index)}
      {@render choice(move, index)}
    {/each}
  {/if}
  {#if !swap && phase !== 'offer' && !view.out[view.seat]}{@render bankButton()}{/if}
{/snippet}

<TableFrame
  {view}
  {client}
  color="var(--room)"
  {chat}
  {onHelp}
  {onExit}
  onLedger={() => ledger.open()}
  {detail}
  everyone={oneDevice}
  beside
>
  <TableCenter {view} {client} clockOnEdge>
    <div class="place">
      <MarketBoard
        {market}
        {stage}
        out={view.out}
        {who}
        nameOf={(seat) => client.nameOf(seat)}
        {marked}
        chosen={swap ? (properties[swap.take ?? swap.give ?? -1]?.cell ?? null) : opened}
        onPick={pick}
      >
        <div class="middle">
          {#if busy}
            <p class="lap">{text.lap(market.lap)}</p>
            <MarketRoll {stage} dice={client.dice} />
          {:else if swap}
            {#if swap.give === null}
              <p>{text.pickGive}</p>
            {:else if swap.take === null}
              <p>{text.pickTake(propertyName(swap.give))}</p>
            {:else}
              <SwapTerms {market} from={view.seat} give={swap.give} take={swap.take} {who} />
            {/if}
          {:else if market.offer}
            <SwapTerms {market} {...market.offer} {who} />
          {:else if phase === 'turn'}
            <p class="lap">{text.lap(market.lap)}</p>
            <div class="dice"><TumblingDice dice={client.dice ?? [1, 1]} size={52} /></div>
            <MarketNews recent={client.recent} {who} />
          {:else if phase === null}
            <p class="lap">{text.lap(market.lap)}</p>
            <MarketNews recent={client.recent} {who} dice={client.dice} lines={3} />
          {:else}
            <MarketNews recent={client.recent} {who} dice={market.dice} />
            {#if phase === 'debt'}<p>{text.debtText}</p>{/if}
            {#if phase === 'closing' && marked.size > 0}<p>{text.buildText}</p>{/if}
          {/if}
        </div>
      </MarketBoard>
      <TableNews {view} {client} stamp={() => null} />
    </div>
  </TableCenter>

  {#snippet bottom()}
    <TurnStatus {view} {client} {hint} {title} />
    <div class="actions">{@render actions()}</div>
    {#if !oneDevice}
      <p class="mine" aria-label={text.mine}>
        <strong>{mine.label}</strong> · {mine.extra}
        <!-- What came or went takes the place of the offers for a moment, so the line never grows. -->
        <span class="swapped">
          <span class={{ covered: mine.change }}>
            · {text.offersLeft(market.offersLeft[view.seat] ?? 0)}
          </span>
          <CoinChange amount={mine.change} />
        </span>
        {#if mine.shout}<Icon name="call" /><span class="visually-hidden">
            {text.canShout}
          </span>{/if}
      </p>
    {/if}
    <p class="keyboard-hint">{text.keyboardHint}</p>
  {/snippet}
</TableFrame>

<Ledger bind:this={ledger} ledger={market.ledger} {who} />
<Bank
  bind:this={bank}
  {market}
  seat={view.seat}
  {moves}
  labels={labelOf}
  onMove={act}
  onLook={(cell) => (looked = cell)}
/>
<BuildPicker
  bind:this={buildPicker}
  {market}
  seat={view.seat}
  {builds}
  labels={labelOf}
  onMove={act}
/>
<Certificate {market} {who} cell={opened} onClose={close}>
  <div class="actions inside">
    {#each choicesAt as move, index (index)}
      {@render choice(move, index)}
    {/each}
    {#if opened === landing && isShort}{@render bankButton()}{/if}
    {#if opened !== landing && choicesAt.length < 2}{@render button(text.close, close)}{/if}
  </div>
</Certificate>

<style>
  .place {
    position: absolute;
    inset: 18px 4px;
  }

  .middle {
    display: flex;
    flex-direction: column;
    justify-content: safe center;
    gap: 7px;
    height: 100%;
    overflow-y: auto;
    padding: 2px;
    text-align: center;
    font-size: 15px;
    line-height: 19px;
  }

  .lap {
    font-weight: 700;
  }

  .dice {
    flex: none;
    align-self: center;
    padding: 6px;
  }

  .actions {
    display: flex;
    gap: 10px;
    min-height: 56px;
    padding: 0 20px;
  }

  .inside {
    flex: none;
    gap: 8px;
    padding: 0;
  }

  .actions .button {
    flex: 1 1 0;
    min-width: 0;
    min-height: 56px;
    padding: 2px 6px;
    white-space: normal;
    font-size: 18px;
    line-height: 20px;
  }

  .inside .button {
    font-size: 17px;
  }

  .actions .bank {
    margin-left: auto;
    flex: 0 0 60px;
    flex-direction: column;
    gap: 0;
    font-size: 15px;
    line-height: 17px;
  }

  .actions .first {
    background: var(--kunyit);
    color: var(--ink);
  }

  .actions small {
    display: block;
    font-family: var(--font-body);
    font-weight: 400;
    font-size: 14px;
    line-height: 17px;
  }

  .mine {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 8px 20px 0; /* clear of the shadow of the buttons */
    font-size: 16px;
    line-height: 24px;
    white-space: nowrap;
  }

  .swapped {
    display: grid;
    justify-items: start;
  }

  .swapped > :global(*) {
    grid-area: 1 / 1;
  }

  .covered {
    visibility: hidden;
  }

  .keyboard-hint {
    display: none;
  }

  @media (max-width: 340px) {
    .actions .button {
      font-size: 16px;
    }

    .mine {
      font-size: 14px;
    }
  }

  /* On a low screen the line for errors takes no height while there is none. */
  @media (max-width: 899px) and (max-height: 800px) {
    :global(.status:has(+ .actions) .error:empty) {
      min-height: 0;
      margin-top: -12px;
    }
  }

  @media (min-width: 900px) and (min-height: 600px) {
    .place {
      inset: 32px 20px;
    }

    .middle {
      gap: 14px;
      width: min(100%, 420px);
      margin: 0 auto;
      font-size: 17px;
      line-height: 23px;
    }

    .actions {
      align-self: stretch;
      padding: 0;
    }

    .mine {
      padding: 0;
      font-size: 18px;
    }

    .keyboard-hint {
      display: block;
      font-size: 15px;
      line-height: 20px;
    }
  }
</style>
