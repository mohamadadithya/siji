<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { ClassValue } from 'svelte/elements';

  // An area that scrolls one way. The side that still hides content fades out, so a cut-off row
  // or list shows that there is more. The caller's own element goes inside, so its scoped styles
  // keep working; a horizontal row is at least as wide as the area, so it can center itself.
  let {
    direction = 'horizontal',
    class: className,
    children,
  }: { direction?: 'horizontal' | 'vertical'; class?: ClassValue; children: Snippet } = $props();

  let area: HTMLDivElement;
  let more = $state({ before: false, after: false });

  function measure() {
    const horizontal = direction === 'horizontal';
    const start = horizontal ? area.scrollLeft : area.scrollTop;
    const end = horizontal
      ? area.scrollWidth - area.clientWidth
      : area.scrollHeight - area.clientHeight;
    more = { before: start > 1, after: start < end - 1 };
  }

  // Content that grows or shrinks changes what is hidden without a scroll: watch both sizes.
  $effect(() => {
    const sizes = new ResizeObserver(measure);
    sizes.observe(area);
    for (const child of area.children) sizes.observe(child);
    const children = new MutationObserver(measure);
    children.observe(area, { childList: true, subtree: true });
    return () => {
      sizes.disconnect();
      children.disconnect();
    };
  });
</script>

<div
  class={[
    'scroll-fade',
    direction,
    { 'more-before': more.before, 'more-after': more.after },
    className,
  ]}
  bind:this={area}
  onscroll={measure}
>
  {@render children()}
</div>

<style>
  .scroll-fade {
    --fade: 48px;
    min-width: 0;
    max-width: 100%;
    min-height: 0;
    /* Only the alpha of the mask counts; ink is just an opaque color. */
    mask-image: linear-gradient(
      var(--toward),
      transparent,
      var(--ink) var(--fade-before, 0px),
      var(--ink) calc(100% - var(--fade-after, 0px)),
      transparent
    );
  }

  .horizontal {
    --toward: to right;
    overflow-x: auto;
    overflow-y: hidden;
    /* Focus moved by keyboard scrolls its target clear of the fade. */
    scroll-padding-inline: var(--fade);
  }

  .horizontal > :global(*) {
    min-width: 100%;
    width: max-content;
  }

  .vertical {
    --toward: to bottom;
    overflow-x: hidden;
    overflow-y: auto;
  }

  .more-before {
    --fade-before: var(--fade);
  }

  .more-after {
    --fade-after: var(--fade);
  }
</style>
