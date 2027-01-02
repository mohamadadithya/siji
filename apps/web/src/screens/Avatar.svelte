<script lang="ts">
  import type { Seat } from '@siji/engine';
  import { initialOf } from '../lib/names';

  // A player's initial in their seat's color, so each player keeps one color on every screen.
  let { name, seat, size = 48 }: { name: string; seat: Seat; size?: number } = $props();
</script>

<span class="avatar seat-{seat}" style:--size="{size}px" aria-hidden="true">
  {initialOf(name)}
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
</style>
