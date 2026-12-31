<script lang="ts">
  import type { Snippet } from 'svelte';

  // A cloth banner tied up by its corners, like the painted ones in front of a warung.
  let { children }: { children: Snippet } = $props();
</script>

<div class="banner">
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 2 Q50 8 100 2 V94 Q50 100 0 94 Z" vector-effect="non-scaling-stroke" />
  </svg>
  <div class="content">{@render children()}</div>
</div>

<style>
  /* It hangs by its ropes and sways a little in the wind. */
  .banner {
    position: relative;
    transform-origin: 50% -24px;
    animation: sway 4.5s ease-in-out infinite alternate;
  }

  @keyframes sway {
    from {
      rotate: -0.7deg;
    }
    to {
      rotate: 0.7deg;
    }
  }

  /* The ropes, from the top corners up to the awning. */
  .banner::before,
  .banner::after {
    content: '';
    position: absolute;
    bottom: calc(100% - 4px);
    width: 3px;
    height: 26px;
    background: var(--ink);
  }

  .banner::before {
    left: 1px;
    rotate: -24deg;
    transform-origin: bottom;
  }

  .banner::after {
    right: 1px;
    rotate: 24deg;
    transform-origin: bottom;
  }

  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
  }

  path {
    fill: var(--cloth);
    stroke: var(--ink);
    stroke-width: 3px;
    stroke-linejoin: round;
  }

  .content {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 18px 16px 20px;
    text-align: center;
  }
</style>
