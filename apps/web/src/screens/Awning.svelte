<script lang="ts">
  // The warung's striped awning along the top of the window. Every screen leaves room for it
  // with --awning (see .screen), and pages scroll away underneath.
</script>

<div class="awning" aria-hidden="true"></div>
<div class="bulbs" aria-hidden="true"></div>

<style>
  .awning {
    --stripe: calc(var(--awning) - 2px);
    position: fixed;
    inset: 0 0 auto;
    z-index: 5;
    height: var(--awning);
    background: repeating-linear-gradient(
      90deg,
      var(--terpal) 0 var(--stripe),
      var(--white) var(--stripe) calc(var(--stripe) * 2)
    );
    /* A straight band, then a round scallop at the end of each stripe. */
    mask:
      linear-gradient(#000 0 0) top / 100% calc(100% - var(--stripe) / 2) no-repeat,
      radial-gradient(circle at 50% 0, #000 calc(var(--stripe) / 2), transparent 0) bottom left /
        var(--stripe) calc(var(--stripe) / 2) repeat-x;
    pointer-events: none;
    animation: unroll 600ms cubic-bezier(0.34, 1.4, 0.64, 1);
  }

  :global(.night) .awning {
    background: repeating-linear-gradient(
      90deg,
      var(--terpal) 0 var(--stripe),
      var(--night-awning) var(--stripe) calc(var(--stripe) * 2)
    );
  }

  /* A string of light bulbs hangs below the awning at night. */
  .bulbs {
    display: none;
  }

  :global(.night) .bulbs {
    position: fixed;
    inset: calc(var(--awning) - 4px) 0 auto;
    z-index: 5;
    display: block;
    height: 18px;
    background: radial-gradient(
        circle,
        var(--bulb) 3.5px,
        color-mix(in srgb, var(--bulb) 45%, transparent) 4px,
        transparent 9px
      )
      50% 0 / 38px 18px;
    pointer-events: none;
    animation: glow 2.4s ease-in-out infinite alternate;
  }

  @keyframes glow {
    from {
      opacity: 0.65;
    }
  }

  @keyframes unroll {
    from {
      translate: 0 -100%;
    }
  }
</style>
