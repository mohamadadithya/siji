import type { Card, Color, GameEvent, PlayerView } from '@siji/engine';
import type { ErrorCode } from '@siji/protocol';
import type { Transport, TransportMessage } from '../transport/transport';
import { cuesFor, type Cue } from './cues';

type Played = Extract<GameEvent, { type: 'played' }>;
const pileDepth = 4;

// Keeps the latest view from the Transport and sends the player's intents.
export class GameClient {
  view = $state<PlayerView | null>(null);
  names = $state<[string, string]>(['', '']);
  deadline = $state<number | undefined>(undefined);
  covered = $state(false);
  online = $state(true);
  error = $state<ErrorCode | null>(null);
  lastPlayed = $state<Played | null>(null);
  // What happened in the latest update, for motion and sound.
  events = $state.raw<GameEvent[]>([]);
  cues = $state.raw<Cue[]>([]);
  // The last few cards on the discard pile, top last, so the table can draw them stacked.
  pile = $state.raw<Card[]>([]);
  readonly #transport: Transport;
  readonly #unsubscribe: () => void;

  constructor(transport: Transport) {
    this.#transport = transport;
    this.#unsubscribe = transport.subscribe((message) => this.#receive(message));
  }

  #receive(message: TransportMessage) {
    if (message.type === 'connection') {
      this.online = message.online;
      return;
    }
    if (message.type === 'welcome') return;
    if (message.type === 'error') {
      this.error = message.code;
      return;
    }
    this.error = null;
    const previousColor = this.view?.activeColor ?? message.view.activeColor;
    this.cues = cuesFor(message.events, message.view.seat, previousColor);
    this.events = message.events;
    this.view = message.view;
    this.names = message.names;
    this.deadline = message.deadline;
    this.covered = message.covered ?? false;
    const top = message.view.topCard;
    const restarted = message.events.some((event) => event.type === 'roundStarted');
    const pile = restarted ? [] : this.pile;
    if (top && pile.at(-1)?.id !== top.id) this.pile = [...pile, top].slice(-pileDepth);
    for (const event of message.events) {
      if (event.type === 'roundStarted') this.lastPlayed = null;
      if (event.type === 'played') this.lastPlayed = event;
    }
  }

  get #rev() {
    return this.view?.rev ?? 0;
  }

  play(cardId: string, color?: Color) {
    this.#transport.send({ type: 'play', cardId, color, rev: this.#rev });
  }

  decide(type: 'draw' | 'keep' | 'accept' | 'challenge') {
    this.#transport.send({ type, rev: this.#rev });
  }

  signal(type: 'call' | 'catch' | 'next' | 'reveal' | 'end') {
    this.#transport.send({ type });
  }

  // Leaving tells the server first: mid-match that forfeits it, in the lobby it frees the seat.
  leave() {
    this.#transport.send({ type: 'leave' });
    this.#unsubscribe();
    this.#transport.close();
  }
}
