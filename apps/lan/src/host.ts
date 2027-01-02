// The room host without I/O: the seats of each connection, the checks on every message, the
// spectators and the alarms. Events go in with `now` and any random values; commands come out
// for an adapter to carry out. The Node LAN server and the Android app share it, so it uses no
// sockets, timers, clock or `crypto`.
import type { Phase, Seat } from '@siji/engine';
import { clientMessageSchema, createRoomSchema, pingText } from '@siji/protocol';
import type { ErrorCode, RoomStatus, RoomSummary, ServerMessage } from '@siji/protocol';
import {
  canWatch,
  chatFor,
  createRoom,
  expired,
  handle,
  join,
  mayClose,
  needsAge,
  nextAlarm,
  presence,
  say,
  spectatorStateFor,
  stateFor,
  stir,
  wake,
  type Audience,
  type RoomRecord,
} from '@siji/room/rules';
import * as v from 'valibot';

export type ConnectionId = number;

// `alarm`: `at` replaces the room's alarm; null cancels it. `save`: the room's state after a
// change, before anything is sent, or null once the room closes; an adapter that keeps it can
// bring the room back with `restore`.
export type Command =
  | { type: 'save'; room: string; record: RoomRecord | null }
  | { type: 'send'; connection: ConnectionId; message: ServerMessage }
  | { type: 'close'; connection: ConnectionId; code: number; reason: string }
  | { type: 'alarm'; room: string; at: number | null };

type Seating = { seat: Seat } | { spectator: true } | null;
type Room = { record: RoomRecord; seating: Map<ConnectionId, Seating> };

export type RoomHost = ReturnType<typeof createRoomHost>;

export function createRoomHost() {
  const rooms = new Map<string, Room>();
  const connections = new Map<ConnectionId, string>();

  function send(commands: Command[], connection: ConnectionId, message: ServerMessage) {
    commands.push({ type: 'send', connection, message });
  }

  function refuse(commands: Command[], connection: ConnectionId, code: ErrorCode) {
    send(commands, connection, { type: 'error', code });
    commands.push({ type: 'close', connection, code: 1008, reason: code });
  }

  function audience(room: Room): Audience {
    const online = new Set<Seat>();
    let spectators = 0;
    for (const seating of room.seating.values()) {
      if (seating && 'seat' in seating) online.add(seating.seat);
      if (seating && 'spectator' in seating) spectators++;
    }
    return { online: [...online], spectators };
  }

  function publish(commands: Command[], room: Room, events: Parameters<typeof stateFor>[2]) {
    const people = audience(room);
    for (const [connection, seating] of room.seating) {
      if (seating && 'seat' in seating) {
        send(commands, connection, stateFor(room.record, seating.seat, events, people));
      }
      if (seating && 'spectator' in seating) {
        send(commands, connection, spectatorStateFor(room.record, events, people));
      }
    }
  }

  // One new message, to the players who may read it.
  function publishChat(commands: Command[], room: Room, id: number) {
    for (const [connection, seating] of room.seating) {
      if (!seating || !('seat' in seating)) continue;
      const messages = chatFor(room.record, seating.seat, id - 1);
      if (messages.length > 0) send(commands, connection, { type: 'chat', messages });
    }
  }

  // After a change: save the room, then set its alarm for the turn timer and the cleanup of an
  // empty room, as the Durable Object does.
  function commit(commands: Command[], code: string, room: Room) {
    commands.push({ type: 'save', room: code, record: room.record });
    commands.push({ type: 'alarm', room: code, at: nextAlarm(room.record) });
  }

  // `code` must not be taken (see `has`); `seed` seeds the deck shuffle.
  function create(
    body: string,
    { code, seed, now }: { code: string; seed: number[]; now: number },
  ): { ok: true; commands: Command[] } | { ok: false } {
    const parsed = v.safeParse(createRoomSchema, parseJson(body));
    if (!parsed.success || rooms.has(code)) return { ok: false };
    const record = createRoom(parsed.output.rules, seed, now, parsed.output.seats);
    const room: Room = { record, seating: new Map() };
    rooms.set(code, room);
    const commands: Command[] = [];
    commit(commands, code, room);
    return { ok: true, commands };
  }

  function open(connection: ConnectionId, code: string): Command[] {
    const commands: Command[] = [];
    const room = rooms.get(code);
    if (!room) {
      refuse(commands, connection, 'room_not_found');
      return commands;
    }
    connections.set(connection, code);
    room.seating.set(connection, null);
    return commands;
  }

  // Mirrors the Worker's adapter: the same checks in the same order. `token` is a fresh random
  // token, used only if this message seats a new player, and `fresh` four random words.
  function receive(
    connection: ConnectionId,
    text: string,
    { now, token, fresh }: { now: number; token: string; fresh: number[] },
  ): Command[] {
    const commands: Command[] = [];
    const code = connections.get(connection);
    const room = code === undefined ? undefined : rooms.get(code);
    if (code === undefined || !room) {
      refuse(commands, connection, 'room_not_found');
      return commands;
    }
    if (text === pingText) {
      send(commands, connection, { type: 'pong' });
      return commands;
    }
    const parsed = v.safeParse(clientMessageSchema, parseJson(text));
    if (!parsed.success) {
      send(commands, connection, { type: 'error', code: 'bad_message' });
      return commands;
    }
    const message = parsed.output;
    const seating = room.seating.get(connection) ?? null;

    // Spectators never take a seat and may only leave.
    if (seating && 'spectator' in seating) {
      if (message.type === 'leave') {
        commands.push({ type: 'close', connection, code: 1000, reason: 'left' });
      } else {
        send(commands, connection, { type: 'error', code: 'illegal_action' });
      }
      return commands;
    }

    stir(room.record, fresh);

    if (message.type === 'watch') {
      if (seating) {
        send(commands, connection, { type: 'error', code: 'illegal_action' });
        return commands;
      }
      if (!canWatch(audience(room).spectators)) {
        refuse(commands, connection, 'spectators_full');
        return commands;
      }
      if (needsAge(room.record, message)) {
        refuse(commands, connection, 'adult_room');
        return commands;
      }
      room.seating.set(connection, { spectator: true });
      publish(commands, room, []);
      return commands;
    }

    if (message.type === 'join') {
      if (seating) {
        send(commands, connection, { type: 'error', code: 'illegal_action' });
        return commands;
      }
      const joined = join(room.record, message, now, token);
      if (!joined.ok) {
        refuse(commands, connection, joined.code);
        return commands;
      }
      room.seating.set(connection, { seat: joined.seat });
      const events = [...joined.events, ...presence(room.record, audience(room).online, now)];
      commit(commands, code, room);
      send(commands, connection, { type: 'welcome', token: joined.token, seat: joined.seat });
      publish(commands, room, events);
      send(commands, connection, { type: 'chat', messages: chatFor(room.record, joined.seat) });
      return commands;
    }

    if (!seating) {
      send(commands, connection, { type: 'error', code: 'illegal_action' });
      return commands;
    }
    if (message.type === 'close') {
      if (mayClose(room.record, seating.seat)) return closeRoom(code, room);
      send(commands, connection, { type: 'error', code: 'illegal_action' });
      return commands;
    }
    if (message.type === 'chat') {
      const said = say(room.record, seating.seat, message.text, now);
      if (!said.ok) {
        send(commands, connection, { type: 'error', code: said.code });
        return commands;
      }
      commit(commands, code, room);
      publishChat(commands, room, said.id);
      return commands;
    }
    const change = handle(room.record, seating.seat, message, now, audience(room).online);
    if (!change.ok) {
      send(commands, connection, { type: 'error', code: change.code });
      return commands;
    }
    commit(commands, code, room);
    publish(commands, room, change.events);
    if (message.type === 'leave') {
      room.seating.set(connection, null);
      commands.push({ type: 'close', connection, code: 1000, reason: 'left' });
    }
    return commands;
  }

  // The host closed the room: everyone is told and sent away.
  function closeRoom(code: string, room: Room): Command[] {
    const commands: Command[] = [
      { type: 'save', room: code, record: null },
      { type: 'alarm', room: code, at: null },
    ];
    rooms.delete(code);
    for (const connection of room.seating.keys()) refuse(commands, connection, 'room_closed');
    return commands;
  }

  // The connection has closed, by either side.
  function close(connection: ConnectionId, now: number): Command[] {
    const commands: Command[] = [];
    const code = connections.get(connection);
    connections.delete(connection);
    const room = code === undefined ? undefined : rooms.get(code);
    if (code === undefined || !room) return commands;
    room.seating.delete(connection);
    const events = presence(room.record, audience(room).online, now);
    commit(commands, code, room);
    publish(commands, room, events);
    return commands;
  }

  function alarm(code: string, now: number, fresh: number[]): Command[] {
    const commands: Command[] = [];
    const room = rooms.get(code);
    if (!room) return commands;
    if (expired(room.record, now)) {
      commands.push({ type: 'save', room: code, record: null });
      for (const connection of room.seating.keys()) {
        commands.push({ type: 'close', connection, code: 1001, reason: 'room closed' });
      }
      rooms.delete(code);
      return commands;
    }
    stir(room.record, fresh);
    const events = wake(room.record, now);
    commit(commands, code, room);
    if (events) publish(commands, room, events);
    return commands;
  }

  // A room saved by an earlier host, with no one connected yet; players return with their token.
  function restore(code: string, record: RoomRecord): Command[] {
    rooms.set(code, { record, seating: new Map() });
    return [{ type: 'alarm', room: code, at: nextAlarm(record) }];
  }

  // The rooms on this server, for the host's own screen: how far each one is, its seats, and
  // which seated players are online.
  function summary(): RoomSummary[] {
    return [...rooms].map(([code, room]) => {
      const { online, spectators } = audience(room);
      const players = room.record.names.flatMap((name, seat) =>
        name === null ? [] : [{ name, seat: seat as Seat, online: online.includes(seat as Seat) }],
      );
      const seats = room.record.names.length;
      return { code, status: statusOf(room.record.game.phase), seats, players, spectators };
    });
  }

  return {
    has: (code: string) => rooms.has(code),
    create,
    open,
    receive,
    close,
    alarm,
    restore,
    rooms: summary,
  };
}

const statusByPhase: Record<Phase, RoomStatus> = {
  lobby: 'waiting',
  turn: 'playing',
  drawn: 'playing',
  respond: 'playing',
  dared: 'playing',
  judging: 'playing',
  reward: 'playing',
  place: 'playing',
  buy: 'playing',
  rent: 'playing',
  debt: 'playing',
  closing: 'playing',
  offer: 'playing',
  paused: 'paused',
  roundOver: 'over',
  matchOver: 'over',
};
const statusOf = (phase: Phase) => statusByPhase[phase];

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
