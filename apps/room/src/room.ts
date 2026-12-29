import { apply, createGame, viewFor } from '@siji/engine';
import type { Action, GameEvent, GameState, Rules, Seat } from '@siji/engine';
import { catchDelay, pauseLimit } from '@siji/protocol';
import type { ClientMessage, ErrorCode, ServerMessage } from '@siji/protocol';

// The online room's rules, without I/O: the PartyServer adapter stores the record and calls these.
export type RoomRecord = {
  game: GameState;
  names: [string | null, string | null];
  tokens: [string | null, string | null];
  deadline: number | null; // the turn timer, epoch milliseconds
  remaining: number | null; // turn time left, kept while the game is paused
  pauseEnds: number | null; // from then on the player still here may end the match
  catchableSince: number;
  emptySince: number | null; // nobody connected since then
};

export type Change = { ok: true; events: GameEvent[] } | { ok: false; code: ErrorCode };
type Move = Exclude<ClientMessage, { type: 'join' }>;

export const cleanupDelay = 30 * 60_000;
const seats: Seat[] = [0, 1];
const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

export function createRoom(rules: Rules, rngState: number[], now: number): RoomRecord {
  return {
    game: createGame(rules, rngState),
    names: [null, null],
    tokens: [null, null],
    deadline: null,
    remaining: null,
    pauseEnds: null,
    catchableSince: 0,
    emptySince: now,
  };
}

function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

// The turn timer counts each decision.
function restartTimer(room: RoomRecord, now: number) {
  const { phase, rules } = room.game;
  const deciding = phase === 'turn' || phase === 'drawn' || phase === 'respond';
  room.deadline = rules.timer && deciding ? now + rules.timer * 1_000 : null;
}

function run(room: RoomRecord, seat: Seat, action: Action, now: number): Change {
  const result = apply(room.game, seat, action);
  if (!result.ok) return result;
  const wasCatchable = room.game.catchable;
  room.game = result.state;
  if (room.game.catchable !== null && room.game.catchable !== wasCatchable) {
    room.catchableSince = now;
  }
  if (action.type !== 'call' && action.type !== 'catch') restartTimer(room, now);
  return { ok: true, events: result.events };
}

export function join(
  room: RoomRecord,
  input: { token?: string; name: string },
  now: number,
): { ok: true; seat: Seat; token: string; events: GameEvent[] } | { ok: false; code: 'room_full' } {
  const returning = seats.find((seat) => input.token && room.tokens[seat] === input.token);
  if (returning !== undefined) {
    return { ok: true, seat: returning, token: input.token ?? '', events: [] };
  }
  const seat = seats.find((s) => room.tokens[s] === null);
  if (seat === undefined) return { ok: false, code: 'room_full' };

  const token = newToken();
  room.tokens[seat] = token;
  room.names[seat] = input.name;
  const bothIn = room.tokens.every((t) => t !== null);
  const started =
    bothIn && room.game.phase === 'lobby' ? run(room, 0, { type: 'nextRound' }, now) : null;
  return { ok: true, seat, token, events: started?.ok ? started.events : [] };
}

export function handle(
  room: RoomRecord,
  seat: Seat,
  message: Move,
  now: number,
  online: Seat[],
): Change {
  switch (message.type) {
    case 'reveal':
      return { ok: false, code: 'illegal_action' };
    case 'next':
      return run(room, seat, { type: 'nextRound' }, now);
    case 'catch':
      if (now - room.catchableSince < catchDelay) return { ok: false, code: 'illegal_action' };
      return run(room, seat, message, now);
    case 'end': {
      const opponent = other(seat);
      const waitedOut = room.pauseEnds !== null && now >= room.pauseEnds;
      if (room.game.phase !== 'paused' || !waitedOut || online.includes(opponent)) {
        return { ok: false, code: 'illegal_action' };
      }
      room.pauseEnds = null;
      return run(room, opponent, { type: 'forfeit' }, now);
    }
    case 'leave':
      return leave(room, seat, now);
    default:
      return run(room, seat, message, now);
  }
}

function leave(room: RoomRecord, seat: Seat, now: number): Change {
  if (room.game.phase === 'lobby') {
    room.tokens[seat] = null;
    room.names[seat] = null;
    return { ok: true, events: [] };
  }
  if (room.game.phase === 'matchOver') return { ok: true, events: [] };
  room.pauseEnds = null;
  return run(room, seat, { type: 'forfeit' }, now);
}

// Called after a connection opens or closes: a seated player who is away pauses the game.
export function presence(room: RoomRecord, online: Seat[], now: number): GameEvent[] {
  room.emptySince = online.length === 0 ? (room.emptySince ?? now) : null;
  const away = seats.some((seat) => room.tokens[seat] !== null && !online.includes(seat));

  if (away && room.game.phase !== 'paused') {
    const result = apply(room.game, 0, { type: 'pause' });
    if (!result.ok) return [];
    room.game = result.state;
    room.remaining = room.deadline === null ? null : room.deadline - now;
    room.deadline = null;
    room.pauseEnds = now + pauseLimit;
    return result.events;
  }

  if (!away && room.game.phase === 'paused') {
    const result = apply(room.game, 0, { type: 'resume' });
    if (!result.ok) return [];
    room.game = result.state;
    room.deadline = room.remaining === null ? null : now + room.remaining;
    room.remaining = null;
    room.pauseEnds = null;
    return result.events;
  }
  return [];
}

// The alarm went off: play the timeout if the turn timer ran out.
export function wake(room: RoomRecord, now: number): GameEvent[] {
  if (room.deadline === null || now < room.deadline) return [];
  const result = run(room, room.game.turn, { type: 'timeout' }, now);
  return result.ok ? result.events : [];
}

export function nextAlarm(room: RoomRecord): number | null {
  const times = [room.deadline, room.emptySince === null ? null : room.emptySince + cleanupDelay];
  const set = times.filter((time) => time !== null);
  return set.length === 0 ? null : Math.min(...set);
}

export function expired(room: RoomRecord, now: number) {
  return room.emptySince !== null && now >= room.emptySince + cleanupDelay;
}

export function stateFor(
  room: RoomRecord,
  seat: Seat,
  events: GameEvent[],
): Extract<ServerMessage, { type: 'state' }> {
  const deadline = room.game.phase === 'paused' ? room.pauseEnds : room.deadline;
  return {
    type: 'state',
    rev: room.game.rev,
    view: viewFor(room.game, seat),
    events,
    names: [room.names[0] ?? '', room.names[1] ?? ''],
    ...(deadline === null ? {} : { deadline }),
  };
}
