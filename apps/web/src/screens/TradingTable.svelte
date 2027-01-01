<script lang="ts">
  import {
    buildingCost,
    cellCount,
    marketMoves,
    rentOf,
    salePrice,
    stallAt,
    stalls,
    type Action,
    type Market,
    type PlayerView,
    type Seat,
  } from '@siji/engine';
  import type { Snippet } from 'svelte';
  import type { GameClient } from '../lib/game-client.svelte';
  import { cellName, cellNote, stallName, wealthOf } from '../lib/market';
  import { shoutSiji } from '../lib/sound.svelte';
  import { shortcutKey } from '../lib/table';
  import { strings } from '../strings';
  import Die from './Die.svelte';
  import Icon from './Icon.svelte';
  import Ledger from './Ledger.svelte';
  import MarketBoard from './MarketBoard.svelte';
  import MarketNews from './MarketNews.svelte';
  import SwapTerms from './SwapTerms.svelte';
  import TableCenter from './TableCenter.svelte';
  import TableFrame from './TableFrame.svelte';
  import TableNews from './TableNews.svelte';
  import TurnStatus from './TurnStatus.svelte';

  // The table of Siji Juragan. The middle of the board holds whatever there is to decide; what a
  // player can do with a cell shows once they tap it. Everything is open, so on one device the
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
  const deciding = $derived(view.turn === view.seat);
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
    changedAt = Date.now();
  });
  const isShout = (move: Action) => move.type === 'payRent' && move.siji;
  function act(move: Action) {
    if (Date.now() - changedAt < restTime) return;
    if (isShout(move)) shoutSiji();
    client.trade(move);
  }

  // A cell to read about. It stays while others play, and makes way for a decision.
  const moment = $derived(deciding ? view.rev : -1);
  let looked = $state.raw<{ cell: number; moment: number } | null>(null);
  const lookedAt = $derived(looked?.moment === moment ? looked.cell : null);
  // A swap in the making, dropped once the state moves on.
  type Draft = { rev: number; give: number | null; take: number | null };
  let draft = $state.raw<Draft | null>(null);
  const swap = $derived(draft?.rev === view.rev ? draft : null);

  const offers = $derived(moves.filter((move) => move.type === 'offerSwap'));
  const marked = $derived.by(() => {
    const spots = (list: number[]) => list.map((stall) => stalls[stall]?.cell ?? 0);
    if (swap) {
      const takes = offers.filter(({ give }) => give === swap.give).map(({ take }) => take);
      return new Set(spots([...offers.map(({ give }) => give), ...takes]));
    }
    return new Set(moves.flatMap((move) => cellOf(move) ?? []));
  });
  const here = $derived(market.cells[view.seat] ?? 0);
  function cellOf(move: Action): number | null {
    if (move.type === 'ride') return (here + move.steps) % cellCount;
    if (move.type === 'sell' || move.type === 'build') return stalls[move.stall]?.cell ?? null;
    return null;
  }

  function pick(cell: number) {
    if (!swap) {
      looked = lookedAt === cell ? null : { cell, moment };
      return;
    }
    const stall = stallAt(cell);
    if (offers.some(({ give }) => give === stall)) draft = { ...swap, give: stall, take: null };
    else if (marked.has(cell)) draft = { ...swap, take: stall };
  }

  // The stall, the price and what is left are on the button itself.
  function labelOf(move: Action): string {
    const stall = stallAt(here);
    const rent = rentOf(market, stall);
    switch (move.type) {
      case 'buy': {
        const price = stalls[stall]?.price ?? 0;
        return text.buy(price, coins - price);
      }
      case 'pass':
        return phase === 'ride' ? text.noRide : text.pass;
      case 'payRent':
        return move.siji ? text.payOne(rent) : text.pay(rent, coins - rent);
      case 'ride':
        return text.rideHere;
      case 'sell':
        return text.sell(salePrice(market, move.stall));
      case 'build': {
        const level = market.stalls[move.stall]?.level ?? 0;
        const next = (rentOf(market, move.stall) / (level + 1)) * (level + 2);
        return text.build(buildingCost(move.stall), next);
      }
      default:
        return text.endTurn;
    }
  }
  // The choices that do not belong to a cell; offers have a button of their own. "Siji!" goes first.
  const choices = $derived(
    moves
      .filter((move) => cellOf(move) === null && move.type !== 'offerSwap')
      .toSorted((one, other) => Number(isShout(other)) - Number(isShout(one))),
  );

  const hint = $derived.by(() => {
    const hints = text.hints;
    if (view.phase === 'offer' && market.offer?.from === view.seat) {
      return hints.waitOffer(client.nameOf(view.turn));
    }
    const soaked = market.soaked[view.seat] ?? 0;
    switch (phase) {
      case 'turn':
        if (soaked > 0) return hints.soaked(soaked);
        return market.doubles > 0 ? hints.rollAgain : hints.roll;
      case 'debt':
        return hints.debt((market.debt?.amount ?? 0) - coins);
      case 'buy':
      case 'rent':
      case 'ride':
      case 'closing':
      case 'offer':
        return hints[phase];
      default:
        return strings.table.waitFor(client.nameOf(view.turn));
    }
  });
  const title = $derived(
    deciding && !oneDevice
      ? strings.table.yourTurn
      : strings.table.turnOf(client.nameOf(view.turn)),
  );

  const detail = (seat: Seat) => {
    const wealth = wealthOf(market, seat);
    return {
      short: String(wealth.coins),
      label: text.coins(wealth.coins),
      extra: text.worth(wealth.worth),
      shout: market.shouts[seat],
    };
  };
  const mine = $derived(detail(view.seat));

  function shortcut(event: KeyboardEvent) {
    if (shortcutKey(event) === 'd' && !event.repeat && phase === 'turn') act({ type: 'roll' });
  }
</script>

<svelte:window onkeydown={shortcut} />

{#snippet choice(move: Action, index: number)}
  <button
    class={['button', { first: index === 0 && !['pass', 'endTurn'].includes(move.type) }]}
    onclick={() => act(move)}
  >
    {#if isShout(move)}<Icon name="call" />{/if}
    {labelOf(move)}
  </button>
{/snippet}

{#snippet about(cell: number)}
  <h2>{cellName(cell)}</h2>
  <p>{cellNote(market, cell, who)}</p>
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
        out={view.out}
        {who}
        nameOf={(seat) => client.nameOf(seat)}
        {marked}
        chosen={swap ? (stalls[swap.take ?? swap.give ?? -1]?.cell ?? null) : lookedAt}
        onPick={pick}
      >
        <div class="middle">
          {#if swap}
            {#if swap.give === null}
              <p>{text.pickGive}</p>
            {:else if swap.take === null}
              <p>{text.pickTake(stallName(swap.give))}</p>
            {:else}
              {const terms = $derived({ give: swap.give, take: swap.take })}
              <SwapTerms {market} from={view.seat} {...terms} {who} />
              <button class="button first" onclick={() => act({ type: 'offerSwap', ...terms })}>
                {text.offer}
              </button>
            {/if}
            <button class="button" onclick={() => (draft = null)}>{text.cancel}</button>
          {:else if lookedAt !== null}
            {@render about(lookedAt)}
            {#each moves.filter((move) => cellOf(move) === lookedAt) as move, index (index)}
              {@render choice(move, index)}
            {/each}
            <button class="button" onclick={() => (looked = null)}>{text.close}</button>
          {:else if market.offer}
            <SwapTerms {market} {...market.offer} {who} />
            {#if phase === 'offer'}
              <div class="pair">
                <button
                  class="button first"
                  onclick={() => act({ type: 'answerSwap', accept: true })}
                >
                  {text.accept}
                </button>
                <button class="button" onclick={() => act({ type: 'answerSwap', accept: false })}>
                  {text.decline}
                </button>
              </div>
            {/if}
          {:else if phase === 'turn'}
            <p class="lap">{text.lap(market.lap, view.rules.laps)}</p>
            <button
              class="roll"
              aria-label={strings.racing.roll}
              aria-keyshortcuts="D"
              onclick={() => act({ type: 'roll' })}
            >
              {#each client.dice ?? [1, 1] as value, index (index)}<Die {value} size={52} />{/each}
            </button>
            <MarketNews recent={client.recent} {who} />
          {:else if phase === null}
            <p class="lap">{text.lap(market.lap, view.rules.laps)}</p>
            <MarketNews recent={client.recent} {who} dice={client.dice} lines={3} />
          {:else}
            <MarketNews recent={client.recent} {who} dice={market.dice} />
            {#if phase === 'buy' || phase === 'rent'}{@render about(here)}{/if}
            {#if phase === 'ride'}<p>{text.rideText}</p>{/if}
            {#if phase === 'debt'}<p>{text.debtText}</p>{/if}
            {#if phase === 'closing'}
              {#if marked.size > 0}<p>{text.buildText}</p>{/if}
              {#if offers.length > 0}
                <button
                  class="button"
                  onclick={() => (draft = { rev: view.rev, give: null, take: null })}
                >
                  {text.swap}
                </button>
              {/if}
            {/if}
            {#each choices as move, index (index)}
              {@render choice(move, index)}
            {/each}
          {/if}
        </div>
      </MarketBoard>
      <TableNews {view} {client} stamp={() => null} />
    </div>
  </TableCenter>

  {#snippet bottom()}
    <TurnStatus {view} {client} {hint} {title} />
    {#if !oneDevice}
      <p class="mine" aria-label={text.mine}>
        <strong>{mine.label}</strong> · {mine.extra} · {text.offersLeft(
          market.offersLeft[view.seat] ?? 0,
        )}
        {#if mine.shout}<Icon name="call" /><span class="visually-hidden">
            {text.canShout}
          </span>{/if}
      </p>
    {/if}
    <p class="keyboard-hint">{text.keyboardHint}</p>
  {/snippet}
</TableFrame>

<Ledger bind:this={ledger} ledger={market.ledger} {who} />

<style>
  .place {
    position: absolute;
    inset: 18px 4px;
  }

  .middle {
    display: flex;
    flex-direction: column;
    justify-content: safe center;
    gap: 8px;
    height: 100%;
    overflow-y: auto;
    padding: 2px;
    text-align: center;
    font-size: 15px;
    line-height: 19px;
  }

  h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 22px;
    line-height: 24px;
  }

  .lap {
    font-weight: 700;
  }

  .middle .button {
    flex: none;
    min-height: 44px;
    padding: 2px 6px;
    font-size: 17px;
    line-height: 20px;
    white-space: normal;
  }

  .middle .first {
    background: var(--kunyit);
    color: var(--ink);
  }

  .pair {
    display: flex;
    gap: 8px;
  }

  .pair .button {
    flex: 1 1 0;
  }

  .roll {
    display: flex;
    flex: none;
    align-self: center;
    gap: 8px;
    padding: 12px 16px;
    border: var(--edge);
    border-radius: 20px;
    background: var(--kunyit);
    box-shadow: var(--lift);
  }

  .mine {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 0 20px;
    font-size: 16px;
    line-height: 24px;
  }

  .keyboard-hint {
    display: none;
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
