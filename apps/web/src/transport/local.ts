import { callChance, catchChance, chooseMove, type Level } from '@siji/bot';
import {
  apply,
  createGame,
  inPlay,
  isRacing,
  isRefusing,
  isTrading,
  jury,
  viewFor,
} from '@siji/engine';
import type { Action, GameEvent, GameState, Result, Rules, Seat } from '@siji/engine';
import {
  matchTime,
  phaseTime,
  restartsClock,
  type ClientMessage,
  type ErrorCode,
  type ServerMessage,
} from '@siji/protocol';
import { walkTime } from '../lib/walk';
import type { Transport, TransportMessage } from './transport';

// What a reload needs to pick a match up again: the game, whose cards are uncovered, and when
// the turn time runs out. `matchLeft`: the match time left when it was saved, in milliseconds.
export type LocalMatch = {
  names: string[];
  state: GameState;
  shownSeat: Seat;
  deadline?: number;
  matchLeft?: number;
  bots?: Level;
};

type LocalSetup = {
  names: string[]; // two to ten players, one per seat
  rules: Rules;
  rngState?: number[];
  // How good the bots are. With bots, seat 0 is the only person, and the phone stays with them.
  bots?: Level;
  // A match saved by `onSave`; it replaces the new game the other fields would start.
  saved?: LocalMatch;
  onSave?: (match: LocalMatch) => void;
};

// After a move that passes the turn, the mover sees it land for this long before the cards
// are covered for the hand-over.
export const handOverDelay = 700;

// Drawn cards land one after another, so each one after the first keeps the table open longer.
export const extraCardDelay = 120;

// The cards of a new round are dealt in about this long.
const dealTime = 1_000;

const mostDrawn = (events: GameEvent[]) =>
  Math.max(1, ...events.map((event) => (event.type === 'drew' ? event.count : 0)));

// A mover left with one card gets this long to say Siji before the cards are covered. It is
// longer than the online head start before a catch, so the next player may catch right away.
export const callTime = 3_000;

// The jury reads its verdict this long before the cards are covered for the next player.
export const verdictTime = 2_500;

// A bot takes this long to move, so its moves can be followed, and longer to notice that someone
// forgot "Siji!". A bot that forgot leaves the others time to catch it.
export const botTimes = {
  move: [800, 1_600],
  call: [600, 1_000],
  catch: [2_000, 4_000],
  forgotten: [3_000, 3_500],
} as const satisfies Record<string, readonly [number, number]>;
// shortcut: the pawns of Siji Juragan do not walk yet, so this is the time to read what a roll
// did. It goes once `walkTime` knows their walk.
const rollReading = 1_200;
const between = ([least, most]: readonly [number, number]) =>
  least + Math.random() * (most - least);

// Single-device mode: the engine runs in this tab, and this adapter plays the server's role.
export function createLocalTransport(setup: LocalSetup): Transport {
  const { rules, rngState, saved, onSave } = setup;
  const names = saved?.names ?? setup.names;
  const bots = saved ? saved.bots : setup.bots;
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
  // The match time: `matchEnds` while it runs, and what is left of it while it does not.
  let matchLeft = saved?.matchLeft;
  let matchEnds: number | undefined;
  let matchTimer: ReturnType<typeof setTimeout> | undefined;
  let botTimer: ReturnType<typeof setTimeout> | undefined;

  const finished = () => state.phase === 'roundOver' || state.phase === 'matchOver';
  // Results are shown from the winner's side.
  const activeSeat = (): Seat => {
    if (bots) return 0;
    return finished() && state.winner !== null ? state.winner : state.turn;
  };
  // These games have nothing to hide, so there the phone is never handed over.
  const open = () =>
    [isRefusing, isRacing, isTrading].some((hasNoHands) => hasNoHands(state.rules));
  const covered = () => !open() && !finished() && activeSeat() !== shownSeat;

  function message(events: GameEvent[], seat = activeSeat()): ServerMessage {
    return {
      type: 'state',
      rev: state.rev,
      view: viewFor(state, seat),
      events,
      names,
      ...(deadline === undefined ? {} : { deadline }),
      ...(matchLeft === undefined ? {} : { matchEnds: matchEnds ?? Date.now() + matchLeft }),
      ...(covered() && seat !== shownSeat ? { covered: true } : {}),
    };
  }

  function save() {
    const left = matchEnds === undefined ? matchLeft : matchEnds - Date.now();
    onSave?.({
      names,
      state,
      shownSeat,
      ...(deadline === undefined ? {} : { deadline }),
      ...(left === undefined ? {} : { matchLeft: left }),
      ...(bots ? { bots } : {}),
    });
  }

  function publish(events: GameEvent[], seat = activeSeat()) {
    const update = message(events, seat);
    for (const listener of listeners) listener(update);
  }

  function fail(code: ErrorCode) {
    for (const listener of listeners) listener({ type: 'error', code });
  }

  // The turn timer starts only once the cards are revealed. A resumed
  // match passes the deadline it was saved with.
  function schedule(until?: number) {
    clearTimeout(timer);
    timer = undefined;
    deadline = undefined;
    const time = phaseTime(state.rules, state.phase);
    if (time === null || covered()) return;
    deadline = until ?? Date.now() + time;
    timer = setTimeout(
      () => run(state.turn, { type: 'timeout' }),
      Math.max(0, deadline - Date.now()),
    );
  }

  // The match time runs only while someone can play: not while the phone is handed over.
  function runMatchTime() {
    const over = finished() || state.timeUp;
    const running = !over && inPlay(state.phase) && !covered();
    if (matchEnds !== undefined && !running) {
      clearTimeout(matchTimer);
      matchLeft = matchEnds - Date.now();
      matchEnds = undefined;
    }
    if (over) matchLeft = undefined;
    if (matchLeft === undefined || matchEnds !== undefined || !running) return;
    matchEnds = Date.now() + matchLeft;
    matchTimer = setTimeout(() => run(state.turn, { type: 'timeUp' }), matchLeft);
  }

  function run(seat: Seat, action: Action) {
    const wasOnTable = inPlay(state.phase) && !covered();
    const result = action.type === 'vote' ? agree(action) : apply(state, seat, action);
    if (!result.ok) return fail(result.code);
    const before = state;
    state = result.state;
    if (finished()) shownSeat = activeSeat();
    if (restartsClock(before, state, action.type)) schedule();
    if (result.events.some((event) => event.type === 'roundStarted')) {
      matchLeft = matchTime(state.rules) ?? undefined;
    }
    runMatchTime();
    save();
    planBots(result.events);
    if (!wasOnTable || !covered()) return publish(result.events);
    landThenCover(result.events);
  }

  // The next thing a bot does, planned anew after every change.
  function planBots(events: GameEvent[]) {
    clearTimeout(botTimer);
    if (!bots || finished() || !inPlay(state.phase)) return;
    const plan = (time: readonly [number, number], seat: Seat, action: () => Action) => {
      botTimer = setTimeout(() => run(seat, action()), landing(events) + between(time));
    };
    const late = state.catchable;
    if (late !== null && late !== 0 && Math.random() < callChance[bots]) {
      return plan(botTimes.call, late, () => ({ type: 'call' }));
    }
    const catcher = state.hands.findIndex(
      (_, seat) => seat > 0 && seat !== late && !state.out[seat],
    );
    if (late !== null && catcher > 0 && Math.random() < catchChance[bots]) {
      return plan(botTimes.catch, catcher as Seat, () => ({ type: 'catch' }));
    }
    const { turn } = state;
    if (turn === 0) return;
    const time = late === null || late === 0 ? botTimes.move : botTimes.forgotten;
    // A bot gets what a person in its seat would see.
    plan(time, turn, () => chooseMove(viewFor(state, turn), bots, Math.random));
  }

  // How long the cards of this change are still on their way.
  function landing(events: GameEvent[]) {
    if (events.some((event) => event.type === 'roundStarted')) return dealTime;
    const reading = events.some((event) => event.type === 'rolledDice') ? rollReading : 0;
    return (mostDrawn(events) - 1) * extraCardDelay + walkTime(events) + reading;
  }

  // The players around the phone judge a dare together, so one answer is the whole jury's vote.
  function agree(vote: Extract<Action, { type: 'vote' }>): Result {
    const events: GameEvent[] = [];
    let current = state;
    for (const juror of jury(state)) {
      const result = apply(current, juror, vote);
      if (!result.ok) return result;
      events.push(...result.events);
      current = result.state;
      if (current.phase !== 'judging') break;
    }
    return { ok: true, state: current, events };
  }

  // The mover sees the result from their own seat first; until the cover, only their "Siji!"
  // is taken.
  function landThenCover(events: GameEvent[]) {
    publish(events, shownSeat);
    clearTimeout(handOver);
    handOver = setTimeout(() => {
      handOver = undefined;
      publish([]);
    }, tableTime(events));
  }

  function tableTime(events: GameEvent[]) {
    if (state.catchable === shownSeat) return callTime;
    if (events.some((event) => event.type === 'judged')) return verdictTime;
    return handOverDelay + (mostDrawn(events) - 1) * extraCardDelay;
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
        runMatchTime();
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
    clearTimeout(matchTimer);
    clearTimeout(handOver);
    clearTimeout(botTimer);
    listeners.clear();
  }

  // A resumed match goes on with the turn time it had left; a new one deals the first round.
  if (saved) {
    schedule(saved.deadline);
    runMatchTime();
    planBots([]);
  } else {
    run(0, { type: 'nextRound' });
    shownSeat = activeSeat();
    schedule();
    runMatchTime();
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
