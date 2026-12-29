import { backOut, cubicOut } from 'svelte/easing';
import { MediaQuery } from 'svelte/reactivity';
import { crossfade, fade, fly, type TransitionConfig } from 'svelte/transition';

// Durations from the "Gerak dan suara" table in the design document.
export const motion = { play: 280, draw: 220, drawGap: 80, color: 320, hit: 400, win: 1_200 };

const reduced = new MediaQuery('(prefers-reduced-motion: reduce)');
// With reduced motion, a card that would fly fades briefly instead.
const brief = (node: Element) => fade(node, { duration: 120 });

// A played card flies from the hand to the discard pile and bounces once. The opponent's card
// has no starting point on screen, so it drops in from above.
const [sendPair, receivePair] = crossfade({
  duration: motion.play,
  easing: backOut,
  fallback: (node) => fly(node, { y: -180, duration: motion.play, easing: backOut }),
});

type Keyed = { key: string };
export function sendCard(node: Element, params: Keyed) {
  return reduced.current ? brief(node) : sendPair(node, params);
}
export function receiveCard(node: Element, params: Keyed) {
  return reduced.current ? brief(node) : receivePair(node, params);
}

// A drawn card slides in from the deck, one after another.
export function drawCard(node: Element, { order }: { order: number }): TransitionConfig {
  if (reduced.current) return brief(node);
  return fly(node, {
    x: -140,
    y: -260,
    opacity: 1,
    duration: motion.draw,
    delay: order * motion.drawGap,
    easing: cubicOut,
  });
}

// The color field behind the discard pile grows with the new color.
export function growColor(node: Element): TransitionConfig {
  if (reduced.current) return brief(node);
  return {
    duration: motion.color,
    easing: backOut,
    css: (t) => `scale: ${0.4 + 0.6 * t}`,
  };
}
