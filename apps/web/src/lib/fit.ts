import type { Attachment } from 'svelte/attachments';

// Game screens fit the phone's height. The region this is attached to takes the height the
// fixed parts leave it (.fit-region) and sets --fit to how far its picture can zoom, at most 1.
// `fixedHeight` is the part of the design height that does not zoom (labels, padding); the
// picture gets the rest. Buttons and the hand keep their size, so every target stays big
// enough to tap. Below the region's min-height the screen scrolls instead of shrinking more.
export function fitHeight(designHeight: number, fixedHeight = 0): Attachment<HTMLElement> {
  return (node) => {
    const observer = new ResizeObserver(() => {
      const fit = (node.clientHeight - fixedHeight) / (designHeight - fixedHeight);
      node.style.setProperty('--fit', String(Math.max(0, Math.min(1, fit))));
    });
    observer.observe(node);
    return () => observer.disconnect();
  };
}
