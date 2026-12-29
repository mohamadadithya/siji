import type { Color, ErrorCode, GameEvent, PlayerView } from '@siji/engine';

// shortcut: plain types without runtime validation; stage 3 replaces them with Valibot schemas.
export type ClientMessage =
  | { type: 'play'; cardId: string; color?: Color; rev: number }
  | { type: 'draw' | 'keep' | 'accept' | 'challenge'; rev: number }
  | { type: 'call' | 'catch' }
  | { type: 'next' | 'leave' }
  // Single-device mode: the next player's cards open and the turn timer starts.
  | { type: 'reveal' };

export type ServerMessage =
  | {
      type: 'state';
      rev: number;
      view: PlayerView;
      events: GameEvent[];
      names: [string, string];
      deadline?: number; // epoch milliseconds
      covered?: boolean; // the device must be handed over first; a reveal message opens the cards
    }
  | { type: 'error'; code: ErrorCode };
