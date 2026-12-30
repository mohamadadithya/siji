<script lang="ts">
  import Character from '../cards/Character.svelte';

  // The picture of a switch, for inside a role="switch" button: a sleeping onde-onde while off,
  // and a klepon wide awake once on.
  let { on }: { on: boolean } = $props();
</script>

<span class={['toggle', { on }]} aria-hidden="true">
  <span class="knob">
    <Character suit={on ? 'back' : 'kunyit'} mood={on ? 'happy' : 'sleepy'} size={40} />
  </span>
</span>

<style>
  .toggle {
    position: relative;
    flex: none;
    width: 62px;
    height: 32px;
    border: 3px solid var(--ink);
    border-radius: 16px;
    background: color-mix(in srgb, var(--ink-muted) 30%, var(--white));
    box-shadow: inset 0 3px 0 color-mix(in srgb, var(--ink) 18%, transparent);
    transition: background-color 200ms;
  }

  .on {
    background: var(--kunyit);
  }

  /* The knob rolls across and overshoots a little, like the other springy controls. */
  .knob {
    position: absolute;
    top: -7px;
    left: -8px;
    transition:
      translate 280ms cubic-bezier(0.34, 1.56, 0.64, 1),
      rotate 280ms cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  .knob :global(svg) {
    display: block;
  }

  .on .knob {
    translate: 32px;
    rotate: 360deg;
  }
</style>
