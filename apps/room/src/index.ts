// The only file that knows PartyServer. Room rules live in room.ts.
import type { Rules, Seat } from '@siji/engine';
import {
  clientMessageSchema,
  createRoomSchema,
  pingText,
  pongText,
  roomCodePattern,
} from '@siji/protocol';
import type { CreateRoomResponse, ErrorCode, ServerMessage } from '@siji/protocol';
import { getServerByName, routePartykitRequest, Server } from 'partyserver';
import type { Connection, ConnectionContext, WSMessage } from 'partyserver';
import * as v from 'valibot';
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
  randomCode,
  restore,
  say,
  spectatorStateFor,
  stateFor,
  stir,
  wake,
  type Audience,
  type RoomRecord,
} from './room';

// A connection is a seated player or a spectator; before joining or watching it is neither.
type Seating = { seat: Seat } | { spectator: true };

export class RoomServer extends Server<Env> {
  static override options = { hibernate: true };
  room: RoomRecord | null = null;

  override onStart() {
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(pingText, pongText));
    this.prepareTable();
    const sql = this.ctx.storage.sql;
    const [row] = sql.exec<{ record: string }>('SELECT record FROM room WHERE id = 1').toArray();
    this.room = row ? restore(row.record) : null;
  }

  prepareTable() {
    this.ctx.storage.sql.exec(
      'CREATE TABLE IF NOT EXISTS room (id INTEGER PRIMARY KEY, record TEXT NOT NULL)',
    );
  }

  // Called once by the Worker right after it picks a code. False if the code is taken.
  async create(rules: Rules, seats: number) {
    if (this.room) return false;
    // A room that closed took the table with it, and its code may come up again.
    this.prepareTable();
    this.room = createRoom(rules, randomWords(), Date.now(), seats);
    await this.save();
    return true;
  }

  // The state is written to SQLite before any reply goes out.
  async save() {
    if (!this.room) return;
    this.ctx.storage.sql.exec(
      'INSERT OR REPLACE INTO room (id, record) VALUES (1, ?)',
      JSON.stringify(this.room),
    );
    const alarm = nextAlarm(this.room);
    if (alarm === null) await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(alarm);
  }

  // Checked here rather than in the Worker, so the client learns why it was refused.
  override async onConnect(connection: Connection, context: ConnectionContext) {
    if (!(await allowed(this.env.ENTRY_LIMIT, context.request))) {
      return this.refuse(connection, 'rate_limited');
    }
    if (!this.room) this.refuse(connection, 'room_not_found');
  }

  override async onMessage(connection: Connection<Seating>, raw: WSMessage) {
    const room = this.room;
    if (!room) return this.refuse(connection, 'room_not_found');
    const parsed = v.safeParse(clientMessageSchema, parseJson(raw));
    if (!parsed.success) return send(connection, { type: 'error', code: 'bad_message' });
    const message = parsed.output;
    const now = Date.now();
    const seating = connection.state;

    // Spectators never take a seat and may only leave.
    if (seating && 'spectator' in seating) {
      if (message.type === 'leave') return connection.close(1000, 'left');
      return send(connection, { type: 'error', code: 'illegal_action' });
    }

    stir(room, randomWords());

    if (message.type === 'watch') {
      if (seating) return send(connection, { type: 'error', code: 'illegal_action' });
      if (!canWatch(this.audience().spectators)) return this.refuse(connection, 'spectators_full');
      if (needsAge(room, message)) return this.refuse(connection, 'adult_room');
      connection.setState({ spectator: true });
      return this.publish([]);
    }

    if (message.type === 'join') {
      if (seating) return send(connection, { type: 'error', code: 'illegal_action' });
      const joined = join(room, message, now);
      if (!joined.ok) return this.refuse(connection, joined.code);
      connection.setState({ seat: joined.seat });
      const events = [...joined.events, ...presence(room, this.audience().online, now)];
      await this.save();
      send(connection, { type: 'welcome', token: joined.token, seat: joined.seat });
      this.publish(events);
      return send(connection, { type: 'chat', messages: chatFor(room, joined.seat) });
    }

    if (!seating) return send(connection, { type: 'error', code: 'illegal_action' });
    if (message.type === 'close') {
      if (mayClose(room, seating.seat)) return this.closeRoom();
      return send(connection, { type: 'error', code: 'illegal_action' });
    }
    if (message.type === 'chat') {
      const said = say(room, seating.seat, message.text, now);
      if (!said.ok) return send(connection, { type: 'error', code: said.code });
      await this.save();
      return this.publishChat(said.id);
    }
    const change = handle(room, seating.seat, message, now, this.audience().online);
    if (!change.ok) return send(connection, { type: 'error', code: change.code });
    await this.save();
    this.publish(change.events);
    if (message.type === 'leave') {
      connection.setState(null);
      connection.close(1000, 'left');
    }
  }

  override async onClose(connection: Connection) {
    if (!this.room) return;
    const events = presence(this.room, this.audience(connection.id).online, Date.now());
    await this.save();
    this.publish(events, connection.id);
  }

  override async onAlarm() {
    if (!this.room) return;
    const now = Date.now();
    if (expired(this.room, now)) {
      return this.forget();
    }
    stir(this.room, randomWords());
    const events = wake(this.room, now);
    await this.save();
    if (events) this.publish(events);
  }

  async forget() {
    this.room = null;
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  // The room is gone before anyone hears of it, so nobody can come back to it.
  async closeRoom() {
    const everyone = this.connected();
    await this.forget();
    for (const connection of everyone) this.refuse(connection, 'room_closed');
  }

  // `leaving`: a connection that is closing but still listed.
  connected(leaving?: string) {
    return [...this.getConnections<Seating>()].filter((connection) => connection.id !== leaving);
  }

  audience(leaving?: string): Audience {
    const online = new Set<Seat>();
    let spectators = 0;
    for (const { state } of this.connected(leaving)) {
      if (state && 'seat' in state) online.add(state.seat);
      if (state && 'spectator' in state) spectators++;
    }
    return { online: [...online], spectators };
  }

  publish(events: Parameters<typeof stateFor>[2], leaving?: string) {
    const room = this.room;
    if (!room) return;
    const audience = this.audience(leaving);
    for (const connection of this.connected(leaving)) {
      const { state } = connection;
      if (state && 'seat' in state) send(connection, stateFor(room, state.seat, events, audience));
      if (state && 'spectator' in state) {
        send(connection, spectatorStateFor(room, events, audience));
      }
    }
  }

  // One new message, to the players who may read it.
  publishChat(id: number) {
    const room = this.room;
    if (!room) return;
    for (const connection of this.connected()) {
      const { state } = connection;
      if (!state || !('seat' in state)) continue;
      const messages = chatFor(room, state.seat, id - 1);
      if (messages.length > 0) send(connection, { type: 'chat', messages });
    }
  }

  refuse(connection: Connection, code: ErrorCode) {
    send(connection, { type: 'error', code });
    connection.close(1008, code);
  }
}

const randomWords = () => Array.from(crypto.getRandomValues(new Uint32Array(4)));

function send(connection: Connection, message: ServerMessage) {
  connection.send(JSON.stringify(message));
}

function parseJson(raw: WSMessage): unknown {
  if (typeof raw !== 'string') return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// Limits count per client address; Cloudflare sets this header and clients cannot.
async function allowed(limiter: RateLimit, request: Request) {
  const key = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  const { success } = await limiter.limit({ key });
  return success;
}

async function createRoomResponse(request: Request, env: Env) {
  if (!(await allowed(env.CREATE_LIMIT, request))) {
    return new Response('Too many rooms', { status: 429 });
  }
  const body: unknown = await request.json().catch(() => null);
  const parsed = v.safeParse(createRoomSchema, body);
  if (!parsed.success) return new Response('Bad request', { status: 400 });
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode();
    const room = await getServerByName(env.Room, code);
    if (await room.create(parsed.output.rules, parsed.output.seats)) {
      return Response.json({ code } satisfies CreateRoomResponse, { status: 201 });
    }
  }
  return new Response('No free room code', { status: 503 });
}

const notFound = () => new Response('Not found', { status: 404 });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/rooms') {
      if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
      return createRoomResponse(request, env);
    }
    const routed = await routePartykitRequest(request, env, {
      // Only well-formed codes reach a Durable Object, so random names do not create objects.
      onBeforeConnect: (_request, lobby) =>
        roomCodePattern.test(lobby.name) ? undefined : notFound(),
    });
    return routed ?? notFound();
  },
} satisfies ExportedHandler<Env>;
