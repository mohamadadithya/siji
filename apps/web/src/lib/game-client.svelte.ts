import type { Color, ErrorCode, GameEvent, PlayerView } from '@siji/engine';
import type { ServerMessage } from '@siji/protocol';
import type { Transport } from '../transport/transport';

type Played = Extract<GameEvent, { type: 'played' }>;

// Keeps the latest view from the Transport and sends the player's intents.
export class GameClient {
  view = $state<PlayerView | null>(null);
  names = $state<[string, string]>(['', '']);
  deadline = $state<number | undefined>(undefined);
  covered = $state(false);
  error = $state<ErrorCode | null>(null);
  lastPlayed = $state<Played | null>(null);
  readonly #transport: Transport;
  readonly #unsubscribe: () => void;

  constructor(transport: Transport) {
    this.#transport = transport;
    this.#unsubscribe = transport.subscribe((message) => this.#receive(message));
  }

  #receive(message: ServerMessage) {
    if (message.type === 'error') {
      this.error = message.code;
      return;
    }
    this.error = null;
    this.view = message.view;
    this.names = message.names;
    this.deadline = message.deadline;
    this.covered = message.covered ?? false;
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

  signal(type: 'call' | 'catch' | 'next' | 'reveal') {
    this.#transport.send({ type });
  }

  close() {
    this.#unsubscribe();
    this.#transport.close();
  }
}
