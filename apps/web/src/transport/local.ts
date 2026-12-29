import { apply, createGame, viewFor } from '@siji/engine';
import type { Action, GameEvent, Rules, Seat } from '@siji/engine';
import { catchDelay } from '@siji/protocol';
import type { ClientMessage, ErrorCode, ServerMessage } from '@siji/protocol';
import type { Transport, TransportMessage } from './transport';

type LocalSetup = { names: [string, string]; rules: Rules; rngState?: number[] };

// Single-device mode: the engine runs in this tab, and this adapter plays the server's role.
export function createLocalTransport({ names, rules, rngState }: LocalSetup): Transport {
  const listeners = new Set<(message: TransportMessage) => void>();
  let state = createGame(rules, rngState ?? Array.from(crypto.getRandomValues(new Uint32Array(4))));
  let shownSeat: Seat = 0;
  let catchableSince = 0;
  let deadline: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const finished = () => state.phase === 'roundOver' || state.phase === 'matchOver';
  // Results are shown from the winner's side.
  const activeSeat = (): Seat => (finished() && state.winner !== null ? state.winner : state.turn);
  const covered = () => !finished() && activeSeat() !== shownSeat;

  function message(events: GameEvent[]): ServerMessage {
    return {
      type: 'state',
      rev: state.rev,
      view: viewFor(state, activeSeat()),
      events,
      names,
      ...(deadline === undefined ? {} : { deadline }),
      ...(covered() ? { covered: true } : {}),
    };
  }

  function publish(events: GameEvent[]) {
    const update = message(events);
    for (const listener of listeners) listener(update);
  }

  function fail(code: ErrorCode) {
    for (const listener of listeners) listener({ type: 'error', code });
  }

  // The turn timer counts each decision, and starts only once the cards are revealed.
  function schedule() {
    clearTimeout(timer);
    timer = undefined;
    deadline = undefined;
    const deciding = state.phase === 'turn' || state.phase === 'drawn' || state.phase === 'respond';
    if (!state.rules.timer || !deciding || covered()) return;
    const duration = state.rules.timer * 1_000;
    deadline = Date.now() + duration;
    timer = setTimeout(() => run(state.turn, { type: 'timeout' }), duration);
  }

  function run(seat: Seat, action: Action) {
    const result = apply(state, seat, action);
    if (!result.ok) return fail(result.code);
    const wasCatchable = state.catchable;
    state = result.state;
    if (state.catchable !== null && state.catchable !== wasCatchable) catchableSince = Date.now();
    if (finished()) shownSeat = activeSeat();
    if (action.type !== 'call' && action.type !== 'catch') schedule();
    publish(result.events);
  }

  function send(input: ClientMessage) {
    const seat = activeSeat();
    switch (input.type) {
      case 'reveal':
        shownSeat = seat;
        schedule();
        return publish([]);
      case 'leave':
        return close();
      case 'join':
      case 'end':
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
    listeners.clear();
  }

  run(0, { type: 'nextRound' });
  shownSeat = activeSeat();
  schedule();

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
