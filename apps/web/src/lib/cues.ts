import type { Color, GameEvent, Seat } from '@siji/engine';

// What the player should see, hear and feel for one state update.
export type Cue = 'play' | 'draw' | 'color' | 'hit' | 'call' | 'win';

export function cuesFor(events: GameEvent[], seat: Seat, previousColor: Color): Cue[] {
  const cues = new Set<Cue>();
  for (const event of events) {
    switch (event.type) {
      case 'played': {
        cues.add('play');
        if (event.color !== previousColor) cues.add('color');
        const kind = event.card.face.kind;
        if (event.seat !== seat && (kind === 'draw2' || kind === 'wild4')) cues.add('hit');
        break;
      }
      case 'drew':
        cues.add('draw');
        break;
      case 'called':
        cues.add('call');
        break;
      case 'roundOver':
      case 'matchOver':
        if (event.winner === seat) cues.add('win');
        break;
    }
  }
  return [...cues];
}
