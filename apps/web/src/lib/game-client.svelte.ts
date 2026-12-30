import type { Card, Color, GameEvent, PlayerView, Rules, Seat, SpectatorView } from '@siji/engine';
import type { ErrorCode } from '@siji/protocol';
import type { Transport, TransportMessage } from '../transport/transport';
import { cuesFor, type Cue } from './cues';

type Played = Extract<GameEvent, { type: 'played' }>;
const pileDepth = 4;

// Keeps the latest view from the Transport and sends the player's intents.
export class GameClient {
  view = $state<PlayerView | null>(null);
  // Set instead of `view` when watching a room without a seat.
  watching = $state<SpectatorView | null>(null);
  spectators = $state(0);
  names = $state<string[]>([]);
  away = $state<Seat[]>([]);
  // Rooms only: the seated player who starts matches and sets the rules.
  host = $state<Seat | undefined>(undefined);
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
    if (message.type === 'spectate') this.watching = message.view;
    else {
      const previousColor = this.view?.activeColor ?? message.view.activeColor;
      const { view } = message;
      const responding = view.phase === 'respond' && view.turn === view.seat;
      this.cues = cuesFor(message.events, view.seat, previousColor, responding, view.teams);
      this.view = view;
      this.covered = message.covered ?? false;
    }
    this.events = message.events;
    this.names = message.names;
    this.away = message.away ?? [];
    this.deadline = message.deadline;
    this.spectators = message.spectators ?? 0;
    this.host = message.host;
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

  // `target`: with the 7-0 rule, the player a 7 swaps hands with.
  play(cardId: string, color?: Color, target?: Seat) {
    this.#transport.send({ type: 'play', cardId, color, target, rev: this.#rev });
  }

  nameOf(seat: Seat) {
    return this.names[seat] ?? '';
  }

  decide(type: 'draw' | 'keep' | 'accept' | 'challenge') {
    this.#transport.send({ type, rev: this.#rev });
  }

  signal(type: 'call' | 'catch' | 'next' | 'reveal' | 'end' | 'start') {
    this.#transport.send({ type });
  }

  setRules(rules: Rules) {
    this.#transport.send({ type: 'rules', rules });
  }

  // Leaving tells the server first: mid-match that forfeits it, in the lobby it frees the seat.
  leave() {
    this.#transport.send({ type: 'leave' });
    this.#unsubscribe();
    this.#transport.close();
  }
}
