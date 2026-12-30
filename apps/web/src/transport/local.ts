import { apply, createGame, viewFor } from '@siji/engine';
import type { Action, GameEvent, GameState, Rules, Seat } from '@siji/engine';
import { catchDelay } from '@siji/protocol';
import type { ClientMessage, ErrorCode, ServerMessage } from '@siji/protocol';
import type { Transport, TransportMessage } from './transport';

// What a reload needs to pick a match up again: the game, whose cards are uncovered, and when
// the turn time runs out.
export type LocalMatch = { names: string[]; state: GameState; shownSeat: Seat; deadline?: number };

type LocalSetup = {
  names: string[]; // two to four players, one per seat
  rules: Rules;
  rngState?: number[];
  // A match saved by `onSave`; it replaces the new game the other fields would start.
  saved?: LocalMatch;
  onSave?: (match: LocalMatch) => void;
};

// After a move that passes the turn, the mover sees it land for this long before the cards
// are covered for the hand-over.
export const handOverDelay = 700;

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
  let catchableSince = 0;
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
    const wasCatchable = state.catchable;
    state = result.state;
    if (state.catchable !== null && state.catchable !== wasCatchable) catchableSince = Date.now();
    if (finished()) shownSeat = activeSeat();
    if (action.type !== 'call' && action.type !== 'catch') schedule();
    save();
    if (!wasOnTable || !covered()) return publish(result.events);
    // The mover sees the result from their own seat first; nothing is taken until the cover.
    publish(result.events, shownSeat);
    handOver = setTimeout(() => {
      handOver = undefined;
      publish([]);
    }, handOverDelay);
  }

  function send(input: ClientMessage) {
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
        return fail('illegal_action');
      case 'next':
        return run(seat, { type: 'nextRound' });
      case 'catch':
        if (Date.now() - catchableSince < catchDelay) return fail('illegal_action');
        return run(seat, input);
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
