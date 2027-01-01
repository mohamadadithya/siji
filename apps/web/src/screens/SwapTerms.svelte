<script lang="ts">
  import { incomeOf, swapDue, swapGains, type Market, type Seat } from '@siji/engine';
  import { propertyName } from '../lib/market';
  import { strings } from '../strings';

  // What a swap means for both players: the properties, the coins on top, and their rents.
  let {
    market,
    from,
    give,
    take,
    who,
  }: {
    market: Market;
    from: Seat;
    give: number;
    take: number;
    who: (seat: Seat) => string;
  } = $props();

  const text = strings.trading;
  const to = $derived(market.properties[take]?.owner ?? from);
  const due = $derived(swapDue(give, take));
  const gains = $derived(swapGains(market, { give, take }));
  const sides = $derived([
    { seat: from, property: give, gain: gains.from },
    { seat: to, property: take, gain: gains.to },
  ]);
</script>

<ul>
  {#each sides as { seat, property } (seat)}<li>
      <strong>{text.gives(who(seat), propertyName(property))}</strong>
    </li>{/each}
  <li>{due === 0 ? text.even : text.settles(who(due > 0 ? from : to), Math.abs(due))}</li>
  {#each sides as { seat, gain } (seat)}
    {const before = $derived(incomeOf(market, seat))}
    <li>{text.rentChange(who(seat), before, before + gain)}</li>
  {/each}
</ul>

<style>
  ul {
    margin: 0;
    padding: 0;
    font-size: 14px;
    line-height: 18px;
    list-style: none;
  }
</style>
