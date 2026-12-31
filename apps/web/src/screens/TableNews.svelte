<script lang="ts">
  import type { Color, PlayerView } from '@siji/engine';
  import { fade } from 'svelte/transition';
  import { flash } from '../lib/flash.svelte';
  import type { GameClient } from '../lib/game-client.svelte';
  import { motion, popIn, stampIn } from '../lib/motion';
  import { noticeFor } from '../lib/notices';
  import { teammates } from '../lib/teams';

  // What just happened, over the cards in the middle: a short line for events the cards do not
  // show, and a stamp for the big ones.
  let {
    view,
    client,
    stamp,
    besideHint = false,
    waits = false,
  }: {
    view: PlayerView;
    client: GameClient;
    stamp: () => { text: string; color: Color } | null;
    besideHint?: boolean; // a hint takes the top left of the board
    waits?: boolean; // what the line tells is still on its way
  } = $props();

  const notice = flash(
    () => view.rev,
    () =>
      noticeFor(
        client.events,
        view.seat,
        (seat) => client.nameOf(seat),
        teammates(view, view.seat, client.names),
      ),
    motion.notice,
  );
  const stamped = flash(
    () => view.rev,
    () => stamp(),
    motion.stamp,
  );
</script>

<div class={['notice', { 'beside-hint': besideHint }]} aria-live="polite">
  {#if notice.current && !waits}
    {#key notice.current.rev}
      <span in:popIn out:fade={{ duration: 150 }}>{notice.current.value}</span>
    {/key}
  {/if}
</div>
{#if stamped.current}
  {#key stamped.current.rev}
    <div
      class="stamp"
      style:--stamp-color="var(--{stamped.current.value.color})"
      aria-hidden="true"
      in:stampIn
      out:fade={{ duration: 150 }}
    >
      {stamped.current.value.text}
    </div>
  {/key}
{/if}

<style>
  .notice {
    position: absolute;
    inset: -14px 0 auto;
    z-index: 2;
    display: flex;
    justify-content: center;
    pointer-events: none;
  }

  .notice span {
    padding: 8px 16px;
    border-radius: 20px;
    background: var(--ink);
    color: var(--white);
    font-weight: 700;
    font-size: 15px;
    line-height: 20px;
  }

  .stamp {
    position: absolute;
    left: 50%;
    top: 50%;
    z-index: 3;
    translate: -50% -50%;
    rotate: -8deg;
    padding: 4px 18px;
    border: 4px solid var(--ink);
    border-radius: 18px;
    background: var(--white);
    color: var(--ink);
    box-shadow: 6px 6px 0 var(--stamp-color);
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: 40px;
    line-height: 48px;
    white-space: nowrap;
    pointer-events: none;
  }

  /* The hint takes the top left of the board, so a notice moves below it to the right. */
  .notice.beside-hint {
    top: 52px;
    justify-content: flex-end;
    padding-right: 8px;
  }

  /* Laptop: the same table, wider. Status, hand and buttons share the bottom row. */
  @media (min-width: 900px) and (min-height: 600px) {
    .notice.beside-hint {
      top: -14px;
      justify-content: center;
      padding-right: 0;
    }
  }
</style>
