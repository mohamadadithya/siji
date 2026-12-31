import { backOut, cubicIn, cubicOut } from 'svelte/easing';
import { MediaQuery } from 'svelte/reactivity';
import { crossfade, fade, fly, type TransitionConfig } from 'svelte/transition';

// Durations: play to win come from the "Gerak dan suara" table in the design document.
export const motion = {
  play: 280,
  draw: 220,
  drawGap: 80,
  color: 320,
  hit: 400,
  win: 1_200,
  screen: 320,
  pop: 240,
  bubble: 340,
  flip: 200,
  notice: 1_800,
  stamp: 1_000, // how long an action stamp stays on the table
  demo: 600, // in "Cara main", slow enough to follow
  deal: 1_000, // 7 cards, 70 ms apart, 320 ms each
};

export const reduced = new MediaQuery('(prefers-reduced-motion: reduce)');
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

// The cards of the example match in "Cara main" fly from place to place too, only slower. A card
// that comes from nowhere drops in from `y`, and one that is gone fades.
type DemoCard = Keyed & { y?: number };
const [sendDemo, receiveDemo] = crossfade({
  duration: motion.demo,
  easing: cubicOut,
  fallback: (node, params, intro) =>
    intro
      ? fly(node, { y: (params as DemoCard).y, duration: motion.demo, easing: cubicOut })
      : fade(node, { duration: motion.demo / 2 }),
});
const demoKey = (params: DemoCard) => ({ ...params, key: `demo ${params.key}` });
export function demoCardIn(node: Element, params: DemoCard) {
  return reduced.current ? brief(node) : receiveDemo(node, demoKey(params));
}
export function demoCardOut(node: Element, params: DemoCard) {
  return reduced.current ? brief(node) : sendDemo(node, demoKey(params));
}

// A card new on the shelf of Siji Ngitung comes from a hand, unless it flies in from the deck.
export function shelfCardIn(node: Element, { key, flies }: Keyed & { flies: boolean }) {
  if (flies && !reduced.current) return { duration: 0 };
  return receiveCard(node, { key });
}

// A card that leaves the shelf fades where it lay, below the cards that take its place.
export function shelfCardOut(
  node: HTMLElement,
  { place }: { place: () => DOMRect | undefined },
): TransitionConfig {
  if (reduced.current) return brief(node);
  node.style.transform = '';
  const now = node.getBoundingClientRect();
  const before = place() ?? now;
  const move = `translate(${before.x - now.x}px, ${before.y - now.y}px)`;
  return {
    duration: motion.play,
    css: (t) => `z-index: 0; transform: ${move}; opacity: ${t}`,
  };
}

// A drawn card flies from the deck to where it lands, above everything else on the table. The
// player's own card turns face up on the way. Until its turn comes it stays out of sight.
export function flyFromDeck(
  node: Element,
  {
    x,
    y,
    scale,
    delay,
    turns,
  }: { x: number; y: number; scale: number; delay: number; turns: boolean },
): TransitionConfig {
  return {
    delay,
    duration: motion.draw,
    easing: cubicOut,
    css: (t, u) =>
      `visibility: ${t > 0 ? 'visible' : 'hidden'}; transform: translate(-50%, -50%) translate(${x * u}px, ${y * u}px) perspective(800px) rotateY(${turns ? 180 * u : 0}deg) scale(${1 + (scale - 1) * u})`,
  };
}

// A card new in the hand slides in, one after another. One that flies in from the deck needs no
// motion of its own.
type Arrival = { order: number; flies: boolean };
export function handCardIn(node: Element, { order, flies }: Arrival): TransitionConfig {
  if (reduced.current) return brief(node);
  if (flies) return { duration: 0 };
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

// How one screen gives way to the next. Every kind fits the 600 ms step budget.
// forward/back: pushed in from the side, the old screen slides a little and dims.
// flip: the whole screen turns over like a card, for handing the phone over.
// sheetUp/sheetDown: a sheet rises over the table, which sinks back and dims.
// rise: the new screen rises in as the old one fades.
export type ScreenMotion = 'forward' | 'back' | 'flip' | 'sheetUp' | 'sheetDown' | 'rise';
type ScreenParams = { kind: ScreenMotion };

// A gentler backOut: a 2 % overshoot reads as a spring without wobbling a whole screen.
const spring = (t: number) => {
  const u = t - 1;
  return u * u * (1.8 * u + 0.8) + 1;
};
const dim = (t: number) => `filter: brightness(${0.7 + 0.3 * t})`;
const sink = (t: number) => `transform: scale(${0.94 + 0.06 * t}); ${dim(t)}`;
// Slides move by one phone-column, not by the whole width. Wider than the column, a screen's color
// fills the window and the column does not cover the screen behind it, so both also fade.
const isWide = (node: Element) => node.clientWidth > 480;
const slide = (node: Element) => {
  const distance = Math.min(node.clientWidth, 480);
  const wide = isWide(node);
  return (shift: number, t: number) =>
    `transform: translateX(${shift * distance}px); opacity: ${wide ? t : 1}`;
};
const sheet = (t: number) => `transform: translateY(${(1 - t) * 100}%)`;
// One half of a card turn: the screen shows only in its own half of the time, so the two
// halves never overlap. `p` is 1 when the screen lies flat.
// The perspective grows with the width, so a wide laptop screen turns like a card, not a door,
// and the screen lifts a little (shrinks) while it stands on its edge.
const turn = (node: Element, angle: (p: number) => number) => {
  const perspective = Math.max(1400, node.clientWidth * 2.5);
  return (t: number) => {
    const visible = t >= 0.5;
    const degrees = visible ? angle((t - 0.5) * 2) : 90;
    const lift = 1 - 0.1 * (Math.abs(degrees) / 90);
    // Both properties in every keyframe; one missing would be interpolated across the whole turn.
    return `opacity: ${visible ? 1 : 0}; transform: perspective(${perspective}px) rotateY(${degrees}deg) scale(${lift})`;
  };
};
const turnDuration = 480;

// The last scroll position, kept by a listener: when the next screen scrolls the window to the
// top, the leaving screen is shifted by this much so it stays where it was while it goes.
let scrollTop = 0;
addEventListener('scroll', () => (scrollTop = scrollY), { passive: true });

function onTop(node: Element, top: boolean) {
  if (node instanceof HTMLElement) node.style.zIndex = top ? '2' : '1';
}

export function screenIn(node: Element, { kind }: ScreenParams): TransitionConfig {
  // A screen can come back before its exit ends (a quick change and change back); Svelte then
  // lifts the inert it set, and this lifts the aria-hidden.
  node.removeAttribute('aria-hidden');
  if (node instanceof HTMLElement) node.style.top = '';
  // A new screen starts at its top, even when the last one was scrolled.
  window.scrollTo({ top: 0 });
  if (reduced.current) return fade(node, { duration: 120 });
  onTop(node, kind !== 'back' && kind !== 'sheetDown');
  const duration = motion.screen;
  const move = slide(node);
  switch (kind) {
    case 'forward':
      return { duration, easing: spring, css: (t) => move(1 - t, t) };
    case 'back':
      return { duration, easing: cubicOut, css: (t) => `${move((1 - t) * -0.3, t)}; ${dim(t)}` };
    case 'flip':
      return { duration: turnDuration, css: turn(node, (p) => -90 * (1 - cubicOut(p))) };
    case 'sheetUp':
      return { duration: duration + 60, easing: spring, css: sheet };
    case 'sheetDown':
      return { duration, easing: cubicOut, css: sink };
    case 'rise':
      return fly(node, { y: 24, duration, delay: duration / 3, easing: cubicOut });
  }
}

export function screenOut(node: Element, { kind }: ScreenParams): TransitionConfig {
  // Svelte makes an outgoing screen inert; assistive technology skips it as well.
  node.setAttribute('aria-hidden', 'true');
  if (node instanceof HTMLElement) {
    node.style.position = 'relative';
    node.style.top = `${-scrollTop}px`;
  }
  if (reduced.current) return fade(node, { duration: 80 });
  onTop(node, kind === 'back' || kind === 'sheetDown');
  const duration = motion.screen;
  const move = slide(node);
  switch (kind) {
    case 'forward':
      return { duration, easing: cubicOut, css: (t) => `${move((1 - t) * -0.3, t)}; ${dim(t)}` };
    case 'back':
      return { duration, easing: cubicOut, css: (t) => move(1 - t, t) };
    case 'flip':
      return { duration: turnDuration, css: turn(node, (p) => 90 * cubicIn(1 - p)) };
    case 'sheetUp':
      // The sinking table fades too: on a wide screen the sheet column does not cover it.
      return {
        duration: duration + 60,
        easing: cubicOut,
        css: (t) => `${sink(t)}; opacity: ${isWide(node) ? t : 1}`,
      };
    case 'sheetDown':
      return { duration, easing: cubicIn, css: sheet };
    case 'rise':
      return fade(node, { duration: duration * 0.6 });
  }
}

// Small things that appear on a screen: a notice, a turn heading, a card in a list.
export function popIn(node: Element, { delay = 0 }: { delay?: number } = {}): TransitionConfig {
  if (reduced.current) return fade(node, { duration: 120 });
  return {
    delay,
    duration: motion.pop,
    easing: backOut,
    css: (t) => `opacity: ${Math.min(1, t * 2)}; scale: ${0.6 + 0.4 * t}`,
  };
}

// An action stamp lands on the table like a rubber stamp: from large and tilted to its place.
export function stampIn(node: Element, { delay = 0 }: { delay?: number } = {}): TransitionConfig {
  if (reduced.current) return brief(node);
  return {
    delay,
    duration: motion.pop,
    easing: backOut,
    css: (t, u) => `opacity: ${Math.min(1, t * 3)}; scale: ${1 + u}; rotate: ${-8 - 10 * u}deg`,
  };
}

// A chat bubble springs out of its tail, which `from` names, with a little wobble.
export function bubbleIn(
  node: Element,
  { from }: { from: 'bottom left' | 'bottom right' | 'top right' },
): TransitionConfig {
  if (reduced.current) return brief(node);
  const lean = from === 'bottom left' ? -1 : 1;
  return {
    duration: motion.bubble,
    easing: backOut,
    css: (t, u) =>
      `transform-origin: ${from}; opacity: ${Math.min(1, t * 3)}; scale: ${0.2 + 0.8 * t}; rotate: ${lean * 14 * u}deg`,
  };
}

// The bubble is sucked back into the button it came from.
export function bubbleOut(node: Element): TransitionConfig {
  if (reduced.current) return brief(node);
  return {
    duration: motion.bubble * 0.6,
    easing: cubicIn,
    css: (t) => `transform-origin: top right; opacity: ${t}; scale: ${0.3 + 0.7 * t}`,
  };
}

// An opponent card back lifts out of the fan when played, or slides in after a swap.
export function opponentCardIn(node: Element, { order, flies }: Arrival): TransitionConfig {
  if (reduced.current) return brief(node);
  if (flies) return { duration: 0 };
  return fly(node, {
    y: 120,
    duration: motion.draw,
    delay: order * motion.drawGap,
    easing: cubicOut,
  });
}
export function opponentCardOut(node: Element): TransitionConfig {
  if (reduced.current) return brief(node);
  return fly(node, { y: 80, duration: motion.play * 0.7, easing: cubicOut });
}
