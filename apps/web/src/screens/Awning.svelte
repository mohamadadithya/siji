<script lang="ts">
  // The warung's striped awning along the top of the window. Every screen leaves room for it
  // with --awning (see .screen), and pages scroll away underneath.
</script>

<div aria-hidden="true"></div>

<style>
  div {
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

  @keyframes unroll {
    from {
      translate: 0 -100%;
    }
  }
</style>
