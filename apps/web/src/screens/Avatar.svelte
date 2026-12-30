<script lang="ts">
  import type { Seat } from '@siji/engine';

  // A player's initial in their seat's color, so each player keeps one color on every screen.
  let { name, seat, size = 48 }: { name: string; seat: Seat; size?: number } = $props();
</script>

<span class="avatar seat-{seat}" style:--size="{size}px" aria-hidden="true">
  {name.charAt(0).toUpperCase()}
</span>

<style>
  .avatar {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: var(--size);
    height: var(--size);
    border: 2.5px solid var(--ink);
    border-radius: 50%;
    font-family: var(--font-heading);
    font-weight: 800;
    font-size: calc(var(--size) / 2);
    line-height: 1;
  }

  .seat-0 {
    background: var(--laut);
    color: var(--white);
  }

  .seat-1 {
    background: var(--koral);
    color: var(--ink);
  }

  .seat-2 {
    background: var(--kunyit);
    color: var(--ink);
  }

  .seat-3 {
    background: var(--plum);
    color: var(--white);
  }

  .seat-4 {
    background: var(--card-back);
    color: var(--white);
  }

  .seat-5 {
    background: var(--avatar-pink);
    color: var(--ink);
  }

  .seat-6 {
    background: var(--avatar-lime);
    color: var(--ink);
  }

  .seat-7 {
    background: var(--avatar-brown);
    color: var(--white);
  }

  .seat-8 {
    background: var(--avatar-cyan);
    color: var(--ink);
  }

  .seat-9 {
    background: var(--avatar-slate);
    color: var(--white);
  }
</style>
