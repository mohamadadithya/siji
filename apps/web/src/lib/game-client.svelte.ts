import { inPlay } from '@siji/engine';
import type {
  Action,
  Card,
  Color,
  GameEvent,
  PlayerView,
  PunishmentKind,
  Rules,
  Seat,
  SpectatorView,
} from '@siji/engine';
import type { Level } from '@siji/bot';
import type { ChatMessage, ClientMessage, ErrorCode } from '@siji/protocol';
import type { Transport, TransportMessage } from '../transport/transport';
import { cuesFor, type Cue } from './cues';
import { reduced } from './motion';
import { strings } from '../strings';
import { walkTime } from '@siji/protocol/walk';

type Played = Extract<GameEvent, { type: 'played' }>;
type Matched = Extract<GameEvent, { type: 'matched' }>;
const pileDepth = 4;
const incomingTime = 4_000;
const recentUpdates = 6;

// It is this player's turn to act.
// It is not while the jury judges them.
const decides = ({ phase, turn, seat }: PlayerView) =>
  turn === seat && inPlay(phase) && phase !== 'judging';

export type Roll = { die: number; seat: Seat };

// Keeps the latest view from the Transport and sends the player's intents.
export class GameClient {
  view = $state<PlayerView | null>(null);
  // Set instead of `view` when watching a room without a seat.
  watching = $state<SpectatorView | null>(null);
  spectators = $state(0);
  names = $state<string[]>([]);
  away = $state<Seat[]>([]);
  // The seats bots play in, and how good they are, if any play or will in the next match.
  bots = $state<Seat[]>([]);
  botLevel = $state<Level | undefined>(undefined);
  // Rooms only: the seated player who starts matches and sets the rules.
  host = $state<Seat | undefined>(undefined);
  deadline = $state<number | undefined>(undefined);
  // When the match time runs out.
  matchEnds = $state<number | undefined>(undefined);
  covered = $state(false);
  online = $state(true);
  slow = $state(false); // connected, but answers take long
  error = $state<ErrorCode | null>(null);
  lastPlayed = $state<Played | null>(null);
  // Siji Ngitung: what the player before this one matched.
  lastTurn = $state.raw<{ seat: Seat; matches: Matched[] } | null>(null);
  #turnNow: { seat: Seat; matches: Matched[] } | null = null;
  // Siji-do: the last roll, also once it is used. A new object for every roll.
  rolled = $state.raw<Roll | null>(null);
  // Siji Juragan: what happened in the latest updates, and the last roll, also once the turn is over.
  recent = $state.raw<GameEvent[][]>([]);
  dice = $state.raw<[number, number] | null>(null);
  // The last pawn is still on its way, so the results wait.
  arriving = $state(false);
  #arrivingTimer: ReturnType<typeof setTimeout> | undefined;
  // What happened in the latest update, for motion and sound.
  events = $state.raw<GameEvent[]>([]);
  cues = $state.raw<Cue[]>([]);
  // The last few cards on the discard pile, top last, so the table can draw them stacked.
  pile = $state.raw<Card[]>([]);
  // The messages this player may read, oldest first.
  chat = $state.raw<ChatMessage[]>([]);
  chatOpen = $state(false);
  // The newest message from someone else, for a moment, while the chat is closed.
  incoming = $state.raw<ChatMessage | null>(null);
  #chatSeen = $state(0);
  #chatLoaded = false;
  #incomingTimer: ReturnType<typeof setTimeout> | undefined;
  readonly #transport: Transport;
  readonly #unsubscribe: () => void;

  constructor(transport: Transport) {
    this.#transport = transport;
    this.#unsubscribe = transport.subscribe((message) => this.#receive(message));
  }

  #receive(message: TransportMessage) {
    if (message.type === 'connection') {
      this.online = message.online;
      this.slow = message.slow ?? false;
      return;
    }
    if (message.type === 'welcome' || message.type === 'pong') return;
    if (message.type === 'error') {
      this.error = message.code;
      return;
    }
    this.error = null;
    if (message.type === 'chat') return this.#receiveChat(message.messages);
    if (message.type === 'spectate') this.watching = message.view;
    else {
      const previousColor = this.view?.activeColor ?? message.view.activeColor;
      const { view } = message;
      const responding = view.phase === 'respond' && view.turn === view.seat;
      this.cues = cuesFor(message.events, view.seat, previousColor, responding, view.teams);
      const waited = this.view !== null && !decides(this.view);
      // A dare and a success have a sound of their own, which already calls the player.
      const calls = this.cues.some((cue) => cue === 'dared' || cue === 'success');
      if (waited && decides(view) && !message.covered && !calls) this.cues = [...this.cues, 'turn'];
      this.view = view;
      this.covered = message.covered ?? false;
      this.#holdCues(walkTime(message.events));
    }
    this.events = message.events;
    this.bots = message.bots?.seats ?? [];
    this.botLevel = message.bots?.level;
    // A room leaves the names of its bots to us.
    this.names = message.names.map(
      (name, seat) =>
        name || (this.bots.includes(seat as Seat) ? (strings.bots.cast[seat] ?? '') : ''),
    );
    this.away = message.away ?? [];
    this.deadline = message.deadline;
    this.matchEnds = message.matchEnds;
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
    this.#rememberTurn(message.events, message.view.turn);
    this.#rememberRoll(message.events, message.view);
    this.#rememberMarket(message.events, message.view);
    this.#waitForWalk(message.events);
  }

  // Whose turn it is, who won and what was paid only sound once the dice have landed and the pawns are there.
  #holdCues(time: number) {
    if (time === 0 || reduced.current) return;
    const atOnce = (cue: Cue) => cue === 'roll' || cue === 'call';
    const held = this.cues.filter((cue) => !atOnce(cue));
    this.cues = this.cues.filter(atOnce);
    if (held.length > 0) setTimeout(() => (this.cues = held), time);
  }

  #waitForWalk(events: GameEvent[]) {
    clearTimeout(this.#arrivingTimer);
    this.arriving =
      !reduced.current && walkTime(events) > 0 && events.some(({ type }) => type === 'roundOver');
    if (!this.arriving) return;
    this.#arrivingTimer = setTimeout(() => (this.arriving = false), walkTime(events) + 600);
  }

  // After a reload there is only a die still to use.
  #rememberRoll(events: GameEvent[], { race, turn }: PlayerView | SpectatorView) {
    if (!this.rolled && race && race.die !== null) this.rolled = { die: race.die, seat: turn };
    for (const event of events) {
      if (event.type === 'roundStarted') this.rolled = null;
      if (event.type === 'rolled') this.rolled = event;
      if (event.type === 'madeOne') this.rolled = { die: 1, seat: event.seat };
    }
  }

  #rememberMarket(events: GameEvent[], { market }: PlayerView | SpectatorView) {
    if (!market) return;
    if (events.some(({ type }) => type === 'roundStarted')) {
      this.recent = [];
      this.dice = null;
    }
    const roll = events.findLast((event) => event.type === 'rolledDice');
    this.dice = roll?.dice ?? market.dice ?? this.dice;
    if (events.length > 0) this.recent = [...this.recent, events].slice(-recentUpdates);
  }

  #rememberTurn(events: GameEvent[], turn: Seat) {
    if (events.some((event) => event.type === 'roundStarted')) {
      this.lastTurn = null;
      this.#turnNow = null;
    }
    this.#turnNow?.matches.push(...events.filter((event) => event.type === 'matched'));
    if (this.#turnNow?.seat === turn) return;
    this.lastTurn = this.#turnNow;
    this.#turnNow = { seat: turn, matches: [] };
  }

  // The first list after joining is what was said before; it does not count as new. A list after
  // a reconnect repeats messages already here.
  #receiveChat(messages: ChatMessage[]) {
    const last = this.chat.at(-1)?.id ?? 0;
    const fresh = messages.filter((message) => message.id > last);
    this.chat = [...this.chat, ...fresh];
    if (!this.#chatLoaded || this.chatOpen) this.#chatSeen = this.chat.at(-1)?.id ?? 0;
    else this.#announce(fresh.findLast((message) => message.seat !== this.view?.seat));
    this.#chatLoaded = true;
  }

  #announce(message: ChatMessage | undefined) {
    if (!message) return;
    this.incoming = message;
    clearTimeout(this.#incomingTimer);
    this.#incomingTimer = setTimeout(() => (this.incoming = null), incomingTime);
  }

  get unread() {
    return this.chat.filter(({ id, seat }) => id > this.#chatSeen && seat !== this.view?.seat)
      .length;
  }

  openChat() {
    this.chatOpen = true;
    this.#chatSeen = this.chat.at(-1)?.id ?? 0;
    this.incoming = null;
  }

  closeChat() {
    this.chatOpen = false;
  }

  say(text: string) {
    this.#transport.send({ type: 'chat', text });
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

  // Siji Ngitung: one or two cards on a card of the shelf.
  match(targetId: string, cardIds: string[]) {
    this.#transport.send({ type: 'match', targetId, cardIds, rev: this.#rev });
  }

  place(cardId: string) {
    this.#transport.send({ type: 'place', cardId, rev: this.#rev });
  }

  // Siji Nolak: the plate with this card.
  take(cardId: string) {
    this.#transport.send({ type: 'take', cardId, rev: this.#rev });
  }

  refuse(cardId: string) {
    this.#transport.send({ type: 'refuse', cardId, rev: this.#rev });
  }

  force() {
    this.#transport.send({ type: 'force', rev: this.#rev });
  }

  // Siji-do.
  roll() {
    this.#transport.send({ type: 'roll', rev: this.#rev });
  }

  makeOne() {
    this.#transport.send({ type: 'makeOne', rev: this.#rev });
  }

  movePawn(pawn: number) {
    this.#transport.send({ type: 'move', pawn, rev: this.#rev });
  }

  // Siji Juragan: one of the moves that `marketMoves` lists, which all have a message.
  trade(move: Action) {
    this.#transport.send({ ...move, rev: this.#rev } as ClientMessage);
  }

  decide(type: 'draw' | 'keep' | 'accept' | 'challenge' | 'endTurn') {
    this.#transport.send({ type, rev: this.#rev });
  }

  answerDare(brave: boolean) {
    this.#transport.send({ type: 'answerDare', brave, rev: this.#rev });
  }

  vote(success: boolean) {
    if (!this.view?.dare) return;
    this.#transport.send({ type: 'vote', success, challenge: this.view.dare.challenge });
  }

  dropCard(cardId: string) {
    this.#transport.send({ type: 'dropCard', cardId, rev: this.#rev });
  }

  signal(type: 'call' | 'catch' | 'next' | 'reveal' | 'end' | 'start') {
    this.#transport.send({ type });
  }

  // `index`: which of the punishments in the view.
  punish(index: number, kind: PunishmentKind) {
    this.#transport.send({ type: 'punish', index, kind });
  }

  swapCard(index: number) {
    this.#transport.send({ type: 'swapCard', index });
  }

  setRules(rules: Rules) {
    this.#transport.send({ type: 'rules', rules });
  }

  // Rooms only, and only for the host: bots in the empty seats, or null for none.
  setBots(level: Level | null) {
    this.#transport.send({ type: 'bots', level });
  }

  // Rooms only, and only for the host: everyone is sent home.
  closeRoom() {
    this.#transport.send({ type: 'close' });
  }

  // Leaving tells the server first: mid-match that forfeits it, in the lobby it frees the seat.
  leave() {
    clearTimeout(this.#incomingTimer);
    this.#transport.send({ type: 'leave' });
    this.#unsubscribe();
    clearTimeout(this.#arrivingTimer);
    this.#transport.close();
  }
}
