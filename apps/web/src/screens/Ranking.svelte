<script lang="ts">
  import {
    isRefusing,
    rankingOf,
    type Card,
    type Judge,
    type Market,
    type Race,
    type Rules,
    type Seat,
  } from '@siji/engine';
  import { popIn } from '../lib/motion';
  import { outLabel } from '../lib/table';
  import { strings } from '../strings';
  import Avatar from './Avatar.svelte';

  // Everyone's final place. `hands` holds every seat's remaining cards. A match of one round has
  // no scores, so it shows the points left in hand instead.
  let {
    table,
    hands,
    names,
    seat: own = null,
  }: {
    table: {
      rules: Rules;
      taken: Card[][];
      tea: number[];
      race: Race | null;
      market: Market | null;
      scores: number[];
      out: boolean[];
      winner: Seat | null;
      judge: Judge | null;
    };
    hands: Card[][];
    names: string[];
    seat?: Seat | null;
  } = $props();

  const text = strings.ranking;
  // A player who left the room is not listed, but keeps the place from going to someone else.
  // Nor is the judge, who did not play.
  const ranks = $derived(
    rankingOf({ ...table, hands }).filter(
      ({ seat }) => (names[seat] ?? '') !== '' && seat !== table.judge?.seat,
    ),
  );
  // In Siji Nolak the points are how full a player is.
  const refusing = $derived(isRefusing(table.rules));
  const scored = $derived(table.scores.some((score) => score > 0));

  function result(seat: Seat, pointsLeft: number) {
    const hasFallen = table.market?.fallen.some((one) => one.seat === seat);
    if (hasFallen || table.out[seat]) return outLabel(table, seat);
    if (table.market) return text.worth(-pointsLeft);
    if (scored) {
      const score = table.scores[seat] ?? 0;
      // The same score as someone else below the winner: the points left decided the place.
      const tied = ranks.some(
        (rank) =>
          rank.seat !== seat &&
          rank.seat !== table.winner &&
          !table.out[rank.seat] &&
          table.scores[rank.seat] === score,
      );
      if (!tied || seat === table.winner) return text.score(score);
      if (table.race) return text.tiedPawns(score, pointsLeft);
      return refusing ? text.tiedFull(score, pointsLeft) : text.tied(score, pointsLeft);
    }
    if (refusing) return text.full(pointsLeft);
    if (table.race) return pointsLeft === 0 ? text.allHome : text.pawns(pointsLeft);
    return pointsLeft === 0 && seat === table.winner ? text.finished : text.left(pointsLeft);
  }
</script>

<ul aria-label={text.title}>
  {#each ranks as { seat, place, pointsLeft }, index (seat)}
    <li class={{ own: seat === own }} in:popIn|global={{ delay: 200 + index * 70 }}>
      <span class="place place-{place}">{text.place(place)}</span>
      <Avatar name={names[seat] ?? ''} {seat} size={32} />
      <span class="name">{names[seat]}</span>
      <span class="result">{result(seat, pointsLeft)}</span>
    </li>
  {/each}
</ul>

<style>
  ul {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 4px 8px;
    border-radius: 16px;
    font-size: 14px;
    line-height: 20px;
  }

  .own {
    background: var(--table);
    color: var(--ink);
  }

  .place {
    flex: none;
    min-width: 70px;
    padding: 4px 8px;
    border: 2px solid var(--ink);
    border-radius: 12px;
    background: var(--white);
    color: var(--ink);
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 15px;
    text-align: center;
    white-space: nowrap;
  }

  .place-1 {
    background: var(--kunyit);
    color: var(--ink);
  }

  .place-2 {
    background: var(--table-laut);
  }

  .place-3 {
    background: var(--koral);
    color: var(--ink);
  }

  .name {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
    font-weight: 700;
    font-size: 16px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .result {
    flex: none;
    font-weight: 600;
  }
</style>
