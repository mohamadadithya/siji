import type { GameEvent, Market, Surprise } from '@siji/engine';
import { onDestroy, untrack } from 'svelte';
import type { Cue } from './cues';
import { reduced } from './motion';
import { marketFrames, type MarketFrame } from '@siji/protocol/walk';

// A tab that was out of sight, or a slow phone, catches up at once.
const mostFrames = 60;

type Payday = Extract<MarketFrame, { kind: 'payday' }>;
// The roll already sounds with the update itself.
function cueOf({ kind }: MarketFrame): Cue | null {
  if (kind === 'roll') return null;
  return kind === 'payday' ? 'earn' : kind;
}

// Plays what happened at the market: the dice tumble, the pawn walks, a surprise is read. Whoever
// draws the market waits for it with everything that follows from the roll.
export function marketStage(
  read: () => { market: Pick<Market, 'cells'>; events: GameEvent[] },
  onCue?: (cue: Cue) => void,
) {
  const start = untrack(read);
  let cells = $state.raw(start.market.cells); // where the pawns are drawn
  let frame = $state.raw<MarketFrame | null>(null);
  let surprise = $state.raw<Surprise | null>(null); // stays until everything has been shown
  let payday = $state.raw<Payday | null>(null); // the same
  let queue: MarketFrame[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last = start.events; // these were over before the table opened

  function advance() {
    clearTimeout(timer);
    const next = queue.shift() ?? null;
    frame = next;
    if (!next) {
      surprise = null;
      payday = null;
      cells = untrack(read).market.cells;
      return;
    }
    if (next.kind === 'surprise') surprise = next.card;
    if (next.kind === 'payday') payday = next;
    if (next.kind === 'step' || next.kind === 'jail') cells = cells.with(next.seat, next.cell);
    const cue = cueOf(next);
    if (cue) onCue?.(cue);
    timer = setTimeout(advance, next.time);
  }

  // Before the screen updates, so a decision never flashes by ahead of the dice.
  $effect.pre(() => {
    const { events } = read();
    if (events === last) return;
    last = events;
    const frames = marketFrames(events);
    untrack(() => {
      if (reduced.current || document.hidden || queue.length + frames.length > mostFrames) {
        const end = frames.at(-1);
        const cue = end && cueOf(end);
        if (cue) onCue?.(cue);
        queue = [];
        advance();
        return;
      }
      queue.push(...frames);
      if (!frame) advance();
    });
  });
  onDestroy(() => clearTimeout(timer));

  return {
    get cells() {
      return cells;
    },
    get frame() {
      return frame;
    },
    get payday() {
      return payday;
    },
    get surprise() {
      return surprise;
    },
  };
}
export type MarketStage = ReturnType<typeof marketStage>;
