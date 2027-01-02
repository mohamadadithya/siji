<script lang="ts">
  import {
    gateCoins,
    groupOf,
    installmentOf,
    loanLimit,
    ownedInGroup,
    properties,
    propertiesOf,
    rentFor,
    rentOf,
    type Action,
    type Market,
    type Seat,
  } from '@siji/engine';
  import { propertyName } from '../lib/market';
  import { strings } from '../strings';
  import Building from './Building.svelte';
  import ScrollFade from './ScrollFade.svelte';

  // The loan of a player and all their certificates, with everything the bank does for them now.
  // Anyone may look in at any time; only the player on turn has the buttons.
  let {
    market,
    seat,
    moves,
    labels,
    onMove,
    onLook,
  }: {
    market: Market;
    seat: Seat;
    moves: Action[]; // what this player may do now
    labels: (move: Action) => readonly string[];
    onMove: (move: Action) => void;
    onLook: (cell: number) => void; // to read a certificate
  } = $props();

  const text = strings.trading;
  const words = text.bank;
  let dialog: HTMLDialogElement;
  export const open = () => dialog.showModal();
  // Around one phone this is someone else's bank once the turn is over. Derived, because every
  // update passes the seat again.
  const visitor = $derived(seat);
  $effect(() => {
    void visitor;
    return () => dialog.close();
  });

  const loan = $derived(market.loans[seat] ?? 0);
  const installment = $derived(installmentOf(market, seat));
  const loanMoves = $derived(moves.filter(({ type }) => type === 'borrow' || type === 'repay'));
  const isOpen = $derived(moves.some(({ type }) => ['borrow', 'pawn', 'redeem'].includes(type)));
  const certificates = $derived(
    propertiesOf(market, seat).map((property) => ({
      property,
      ...market.properties[property],
      group: groupOf(property) ?? 'koral',
      moves: moves.filter(
        (move) => (move.type === 'pawn' || move.type === 'redeem') && move.property === property,
      ),
    })),
  );
  const rentText = (property: number) =>
    groupOf(property) === 'utility'
      ? words.diceRent(rentFor(property, ownedInGroup(market, seat, property), 0, 1))
      : words.rent(rentOf(market, property));

  function look(property: number) {
    dialog.close();
    onLook(properties[property]?.cell ?? 0);
  }
</script>

{#snippet button(move: Action)}
  {const label = $derived(labels(move))}
  <button class="button" onclick={() => onMove(move)}>
    <span>
      {label[0]}
      {#if label[1]}<small>{label[1]}</small>{/if}
    </span>
  </button>
{/snippet}

<dialog bind:this={dialog} aria-label={words.title}>
  <h2>{words.title}</h2>
  <ScrollFade direction="vertical">
    <dl>
      <dt>{words.coins}</dt>
      <dd>{text.coins(market.coins[seat] ?? 0)}</dd>
      <dt>{words.loan}</dt>
      <dd>{loan === 0 ? words.noLoan : text.coins(loan)}</dd>
      <dt>{words.salary}</dt>
      <dd>{text.coins(gateCoins)}</dd>
      {#if loan > 0}
        <dt>{words.installment}</dt>
        <dd>{text.coins(-installment.repayment - installment.interest)}</dd>
      {/if}
    </dl>
    <p class="note">{isOpen ? words.limit(loanLimit) : words.closed}</p>
    {#if loanMoves.length > 0}
      <div class="loan">
        {#each loanMoves as move (move.type)}{@render button(move)}{/each}
      </div>
    {/if}
    <h3>{words.certificates(certificates.length)}</h3>
    <ul>
      {#each certificates as { property, group, level = 0, pawned = false, moves: own } (property)}
        <li class={{ pawned }}>
          <button
            class={['title', `group-${group}`]}
            aria-label={words.look(propertyName(property))}
            onclick={() => look(property)}
          >
            {propertyName(property)}
          </button>
          <div class="facts">
            {#if level > 0}<Building {level} {seat} size={38} />{/if}
            <p>{pawned ? text.certificate.pawned : rentText(property)}</p>
          </div>
          {#each own as move (move.type)}{@render button(move)}{/each}
        </li>
      {:else}
        <li class="none">{words.none}</li>
      {/each}
    </ul>
  </ScrollFade>
  <button class="button-primary" onclick={() => dialog.close()}>{text.close}</button>
</dialog>

<style>
  dialog {
    flex-direction: column;
    gap: 12px;
    width: min(440px, calc(100% - 24px));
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

  h2,
  h3,
  p,
  dl,
  dd,
  ul {
    margin: 0;
  }

  h2,
  h3 {
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 22px;
    line-height: 26px;
  }

  h3 {
    padding: 14px 0 8px;
    font-size: 18px;
    line-height: 22px;
  }

  dl {
    display: grid;
    grid-template-columns: auto auto;
    justify-content: space-between;
    gap: 4px 12px;
    font-size: 16px;
    line-height: 21px;
  }

  dd {
    font-weight: 700;
    text-align: right;
  }

  .note {
    padding: 6px 0 10px;
    color: var(--ink-muted);
    font-size: 14px;
    line-height: 18px;
  }

  .loan {
    display: flex;
    gap: 10px;
    padding-bottom: 6px; /* the shadow of the buttons */
  }

  .button {
    flex: 1 1 0;
    min-height: 48px;
    padding: 2px 6px;
    font-size: 16px;
    line-height: 19px;
  }

  small {
    display: block;
    font-family: var(--font-body);
    font-weight: 400;
    font-size: 14px;
    line-height: 16px;
  }

  .button-primary {
    flex: none;
  }

  ul {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    padding: 0 0 6px;
    list-style: none;
  }

  li {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 6px;
    border: var(--edge);
    border-radius: 12px;
    background: var(--white);
  }

  li .button {
    flex: none;
  }

  .none {
    grid-column: 1 / -1;
    border-style: dashed;
    text-align: center;
  }

  .title {
    min-height: 44px;
    padding: 2px 4px;
    border: 2px solid var(--ink);
    border-radius: 8px;
    background: var(--white);
    color: var(--ink);
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 16px;
    line-height: 18px;
  }

  .group-koral {
    background: var(--koral);
  }

  .group-kunyit {
    background: var(--kunyit);
  }

  .group-laut {
    background: var(--laut);
    color: var(--white);
  }

  .group-plum {
    background: var(--plum);
    color: var(--white);
  }

  .facts {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 32px;
    font-size: 15px;
    line-height: 19px;
    text-align: center;
  }

  .pawned .facts {
    color: var(--terpal);
    font-weight: 700;
  }
</style>
