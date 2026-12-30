// The offline LAN server: a laptop runs the rooms and serves the web app to phones on the same
// Wi-Fi or hotspot. It speaks the same HTTP and WebSocket protocol as the Cloudflare Worker, so
// the web app does not know the difference. Room rules come from room.ts; state stays in memory.
import type { Seat } from '@siji/engine';
import { clientMessageSchema, createRoomSchema, roomCodePattern } from '@siji/protocol';
import type { CreateRoomResponse, ErrorCode, ServerMessage } from '@siji/protocol';
import {
  canWatch,
  createRoom,
  expired,
  handle,
  join,
  nextAlarm,
  presence,
  randomCode,
  spectatorStateFor,
  stateFor,
  wake,
  type Audience,
  type RoomRecord,
} from '@siji/room/rules';
import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join as joinPath, resolve, sep } from 'node:path';
import * as v from 'valibot';
import { WebSocket, WebSocketServer, type RawData } from 'ws';

type Seating = { seat: Seat } | { spectator: true } | null;
type Room = { record: RoomRecord; seating: Map<WebSocket, Seating>; timer?: NodeJS.Timeout };

export type LanServer = { url: string; close: () => Promise<void> };

const contentTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

// `publicHost`: the laptop's network address and port. A browser on the laptop that opened
// localhost is sent there, so the invite link and QR work on the phones.
export async function startLanServer({
  port,
  webRoot,
  publicHost,
}: {
  port: number;
  webRoot: string;
  publicHost?: string;
}): Promise<LanServer> {
  const root = resolve(webRoot);
  const rooms = new Map<string, Room>();

  async function serveFile(request: IncomingMessage, response: ServerResponse, pathname: string) {
    const local = /^(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(request.headers.host ?? '');
    if (local && publicHost) {
      response.writeHead(302, { location: `http://${publicHost}${request.url ?? '/'}` });
      return response.end();
    }
    // Anything that is not a file of the web app gets the app itself, which shows the page.
    const path = resolve(joinPath(root, decodeURIComponent(pathname)));
    const inside = path.startsWith(root + sep);
    const file = inside ? await readFile(path).catch(() => null) : null;
    const body = file ?? (await readFile(joinPath(root, 'index.html')));
    const type = file ? contentTypes[extname(path)] : contentTypes['.html'];
    response.writeHead(200, { 'content-type': type ?? 'application/octet-stream' });
    response.end(body);
  }

  async function createRoomResponse(request: IncomingMessage, response: ServerResponse) {
    let text = '';
    for await (const chunk of request) {
      text += String(chunk);
      if (text.length > 10_000) break;
    }
    const parsed = v.safeParse(createRoomSchema, parseJson(text));
    if (!parsed.success) return reply(response, 400, 'Bad request');
    let code = randomCode();
    while (rooms.has(code)) code = randomCode();
    const record = createRoom(parsed.output.rules, randomSeed(), Date.now(), parsed.output.seats);
    rooms.set(code, { record, seating: new Map() });
    schedule(code);
    response.writeHead(201, { 'content-type': 'application/json' });
    response.end(JSON.stringify({ code } satisfies CreateRoomResponse));
  }

  async function respond(request: IncomingMessage, response: ServerResponse) {
    const { pathname } = new URL(request.url ?? '/', 'http://lan');
    if (pathname !== '/api/rooms') return serveFile(request, response, pathname);
    if (request.method !== 'POST') return reply(response, 405, 'Method not allowed');
    return createRoomResponse(request, response);
  }

  const server = createServer((request, response) => {
    respond(request, response).catch(() => reply(response, 500, 'Server error'));
  });

  const sockets = new WebSocketServer({ noServer: true });
  server.on('upgrade', (request, socket, head) => {
    const { pathname } = new URL(request.url ?? '/', 'http://lan');
    const code = /^\/parties\/room\/([^/]+)$/.exec(pathname)?.[1] ?? '';
    if (!roomCodePattern.test(code)) return socket.destroy();
    sockets.handleUpgrade(request, socket, head, (ws) => welcome(ws, code));
  });

  function welcome(ws: WebSocket, code: string) {
    const room = rooms.get(code);
    if (!room) return refuse(ws, 'room_not_found');
    room.seating.set(ws, null);
    ws.on('message', (raw) => receive(code, ws, raw));
    ws.on('close', () => leaveConnection(code, ws));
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

  function publish(room: Room, events: Parameters<typeof stateFor>[2]) {
    const people = audience(room);
    for (const [ws, seating] of room.seating) {
      if (seating && 'seat' in seating) {
        send(ws, stateFor(room.record, seating.seat, events, people));
      }
      if (seating && 'spectator' in seating) {
        send(ws, spectatorStateFor(room.record, events, people));
      }
    }
  }

  // Mirrors the Worker's adapter: the same checks in the same order.
  function receive(code: string, ws: WebSocket, raw: RawData) {
    const room = rooms.get(code);
    if (!room) return refuse(ws, 'room_not_found');
    const parsed = v.safeParse(clientMessageSchema, parseJson(String(raw)));
    if (!parsed.success) return send(ws, { type: 'error', code: 'bad_message' });
    const message = parsed.output;
    const now = Date.now();
    const seating = room.seating.get(ws) ?? null;

    // Spectators never take a seat and may only leave.
    if (seating && 'spectator' in seating) {
      if (message.type === 'leave') return ws.close(1000, 'left');
      return send(ws, { type: 'error', code: 'illegal_action' });
    }

    if (message.type === 'watch') {
      if (seating) return send(ws, { type: 'error', code: 'illegal_action' });
      if (!canWatch(audience(room).spectators)) return refuse(ws, 'spectators_full');
      room.seating.set(ws, { spectator: true });
      return publish(room, []);
    }

    if (message.type === 'join') {
      if (seating) return send(ws, { type: 'error', code: 'illegal_action' });
      const joined = join(room.record, message, now);
      if (!joined.ok) return refuse(ws, joined.code);
      room.seating.set(ws, { seat: joined.seat });
      const events = [...joined.events, ...presence(room.record, audience(room).online, now)];
      schedule(code);
      send(ws, { type: 'welcome', token: joined.token, seat: joined.seat });
      return publish(room, events);
    }

    if (!seating) return send(ws, { type: 'error', code: 'illegal_action' });
    const change = handle(room.record, seating.seat, message, now, audience(room).online);
    if (!change.ok) return send(ws, { type: 'error', code: change.code });
    schedule(code);
    publish(room, change.events);
    if (message.type === 'leave') {
      room.seating.set(ws, null);
      ws.close(1000, 'left');
    }
  }

  function leaveConnection(code: string, ws: WebSocket) {
    const room = rooms.get(code);
    if (!room) return;
    room.seating.delete(ws);
    const events = presence(room.record, audience(room).online, Date.now());
    schedule(code);
    publish(room, events);
  }

  // The turn timer and the cleanup of an empty room, as the Durable Object alarm does.
  function schedule(code: string) {
    const room = rooms.get(code);
    if (!room) return;
    clearTimeout(room.timer);
    const alarm = nextAlarm(room.record);
    if (alarm === null) return;
    room.timer = setTimeout(() => ring(code), Math.max(0, alarm - Date.now()));
  }

  function ring(code: string) {
    const room = rooms.get(code);
    if (!room) return;
    const now = Date.now();
    if (expired(room.record, now)) {
      for (const ws of room.seating.keys()) ws.close(1001, 'room closed');
      rooms.delete(code);
      return;
    }
    const events = wake(room.record, now);
    schedule(code);
    if (events.length > 0) publish(room, events);
  }

  await new Promise<void>((done) => server.listen(port, done));
  const { port: actualPort } = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${actualPort}`,
    close: () =>
      new Promise((done) => {
        for (const room of rooms.values()) clearTimeout(room.timer);
        for (const ws of sockets.clients) ws.terminate();
        sockets.close();
        server.close(() => done());
      }),
  };
}

function send(ws: WebSocket, message: ServerMessage) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message));
}

function refuse(ws: WebSocket, code: ErrorCode) {
  send(ws, { type: 'error', code });
  ws.close(1008, code);
}

function reply(response: ServerResponse, status: number, text: string) {
  response.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' });
  response.end(text);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function randomSeed() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)));
}
