import { apply, createGame, viewFor } from '@siji/engine';
import type { Action, GameEvent, GameState, Rules, Seat } from '@siji/engine';
import type { ClientMessage, ErrorCode, ServerMessage } from '@siji/protocol';
import type { Transport, TransportMessage } from './transport';

// What a reload needs to pick a match up again: the game, whose cards are uncovered, and when
// the turn time runs out.
export type LocalMatch = { names: string[]; state: GameState; shownSeat: Seat; deadline?: number };

type LocalSetup = {
  names: string[]; // two to ten players, one per seat
  rules: Rules;
  rngState?: number[];
  // A match saved by `onSave`; it replaces the new game the other fields would start.
  saved?: LocalMatch;
  onSave?: (match: LocalMatch) => void;
};

// After a move that passes the turn, the mover sees it land for this long before the cards
// are covered for the hand-over.
export const handOverDelay = 700;

// Drawn cards land one after another, so each one after the first keeps the table open longer.
export const extraCardDelay = 120;

// A mover left with one card gets this long to say Siji before the cards are covered. It is
// longer than the online head start before a catch, so the next player may catch right away.
export const callTime = 3_000;

// Single-device mode: the engine runs in this tab, and this adapter plays the server's role.
export function createLocalTransport(setup: LocalSetup): Transport {
  const { rules, rngState, saved, onSave } = setup;
  const names = saved?.names ?? setup.names;
  const listeners = new Set<(message: TransportMessage) => void>();
  let state =
    saved?.state ??
    createGame(
      rules,
      rngState ?? Array.from(crypto.getRandomValues(new Uint32Array(4))),
      names.length,
    );
  let shownSeat: Seat = saved?.shownSeat ?? 0;
  let handOver: ReturnType<typeof setTimeout> | undefined;
  let deadline: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const finished = () => state.phase === 'roundOver' || state.phase === 'matchOver';
  // Results are shown from the winner's side.
  const activeSeat = (): Seat => (finished() && state.winner !== null ? state.winner : state.turn);
  const covered = () => !finished() && activeSeat() !== shownSeat;
  const deciding = () =>
    state.phase === 'turn' || state.phase === 'drawn' || state.phase === 'respond';

  function message(events: GameEvent[], seat = activeSeat()): ServerMessage {
    return {
      type: 'state',
      rev: state.rev,
      view: viewFor(state, seat),
      events,
      names,
      ...(deadline === undefined ? {} : { deadline }),
      ...(!finished() && seat !== shownSeat ? { covered: true } : {}),
    };
  }

  function save() {
    onSave?.({ names, state, shownSeat, ...(deadline === undefined ? {} : { deadline }) });
  }

  function publish(events: GameEvent[], seat = activeSeat()) {
    const update = message(events, seat);
    for (const listener of listeners) listener(update);
  }

  function fail(code: ErrorCode) {
    for (const listener of listeners) listener({ type: 'error', code });
  }

  // The turn timer counts each decision, and starts only once the cards are revealed. A resumed
  // match passes the deadline it was saved with.
  function schedule(until?: number) {
    clearTimeout(timer);
    timer = undefined;
    deadline = undefined;
    if (!state.rules.timer || !deciding() || covered()) return;
    deadline = until ?? Date.now() + state.rules.timer * 1_000;
    timer = setTimeout(
      () => run(state.turn, { type: 'timeout' }),
      Math.max(0, deadline - Date.now()),
    );
  }

  function run(seat: Seat, action: Action) {
    const wasOnTable = deciding() && !covered();
    const result = apply(state, seat, action);
    if (!result.ok) return fail(result.code);
    state = result.state;
    if (finished()) shownSeat = activeSeat();
    if (action.type !== 'call' && action.type !== 'catch') schedule();
    save();
    if (!wasOnTable || !covered()) return publish(result.events);
    landThenCover(result.events);
  }

  // The mover sees the result from their own seat first; until the cover, only their "Siji!"
  // is taken.
  function landThenCover(events: GameEvent[]) {
    publish(events, shownSeat);
    clearTimeout(handOver);
    const drawn = Math.max(1, ...events.map((event) => (event.type === 'drew' ? event.count : 0)));
    handOver = setTimeout(
      () => {
        handOver = undefined;
        publish([]);
      },
      state.catchable === shownSeat ? callTime : handOverDelay + (drawn - 1) * extraCardDelay,
    );
  }

  function callBeforeCover() {
    const result = apply(state, shownSeat, { type: 'call' });
    if (!result.ok) return fail(result.code);
    state = result.state;
    save();
    landThenCover(result.events);
  }

  function send(input: ClientMessage) {
    if (handOver && input.type === 'call' && state.catchable === shownSeat) {
      return callBeforeCover();
    }
    if (handOver && input.type !== 'leave') return fail('illegal_action');
    const seat = activeSeat();
    switch (input.type) {
      case 'reveal':
        shownSeat = seat;
        schedule();
        save();
        return publish([]);
      case 'leave':
        return close();
      case 'join':
      case 'watch':
      case 'end':
      case 'start':
      case 'rules':
      case 'close':
      case 'chat':
        return fail('illegal_action');
      // The phone is passed around, so whoever holds it answers for the punished player.
      case 'punish':
      case 'swapCard':
        return run(state.punishments?.[input.index]?.seats[0] ?? seat, input);
      case 'next':
        return run(seat, { type: 'nextRound' });
      default:
        return run(seat, input);
    }
  }

  function close() {
    clearTimeout(timer);
    clearTimeout(handOver);
    listeners.clear();
  }

  // A resumed match goes on with the turn time it had left; a new one deals the first round.
  if (saved) schedule(saved.deadline);
  else {
    run(0, { type: 'nextRound' });
    shownSeat = activeSeat();
    schedule();
    save();
  }

  return {
    send,
    subscribe(listener) {
      listeners.add(listener);
      listener(message([]));
      return () => listeners.delete(listener);
    },
    close,
  };
}
