// The offline LAN server: a laptop runs the rooms and serves the web app to phones on the same
// Wi-Fi or hotspot. It speaks the same HTTP and WebSocket protocol as the Cloudflare Worker, so
// the web app does not know the difference. This file only carries out host.ts commands with
// `ws`, `http` and timers; state stays in memory.
import { roomCodePattern } from '@siji/protocol';
import type { CreateRoomResponse } from '@siji/protocol';
import { randomCode } from '@siji/room/rules';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join as joinPath, resolve, sep } from 'node:path';
import { WebSocket, WebSocketServer } from 'ws';
import { createRoomHost, type Command, type ConnectionId } from './host';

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
  const host = createRoomHost();
  const sockets = new Map<ConnectionId, WebSocket>();
  const timers = new Map<string, NodeJS.Timeout>();
  let lastConnection = 0;

  function run(commands: Command[]) {
    for (const command of commands) {
      if (command.type === 'send') {
        const ws = sockets.get(command.connection);
        if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(command.message));
      }
      if (command.type === 'close')
        sockets.get(command.connection)?.close(command.code, command.reason);
      if (command.type === 'alarm') setAlarm(command.room, command.at);
    }
  }

  function setAlarm(code: string, at: number | null) {
    clearTimeout(timers.get(code));
    timers.delete(code);
    if (at === null) return;
    const ring = () => {
      timers.delete(code);
      run(host.alarm(code, Date.now(), randomWords()));
    };
    timers.set(code, setTimeout(ring, Math.max(0, at - Date.now())));
  }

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
    let code = randomCode();
    while (host.has(code)) code = randomCode();
    const created = host.create(text, { code, seed: randomWords(), now: Date.now() });
    if (!created.ok) return reply(response, 400, 'Bad request');
    run(created.commands);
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

  const upgrades = new WebSocketServer({ noServer: true });
  server.on('upgrade', (request, socket, head) => {
    const { pathname } = new URL(request.url ?? '/', 'http://lan');
    const code = /^\/parties\/room\/([^/]+)$/.exec(pathname)?.[1] ?? '';
    if (!roomCodePattern.test(code)) return socket.destroy();
    upgrades.handleUpgrade(request, socket, head, (ws) => welcome(ws, code));
  });

  function welcome(ws: WebSocket, code: string) {
    const connection = ++lastConnection;
    sockets.set(connection, ws);
    ws.on('message', (raw) => {
      const random = { token: randomToken(), fresh: randomWords() };
      run(host.receive(connection, String(raw), { now: Date.now(), ...random }));
    });
    ws.on('close', () => {
      sockets.delete(connection);
      run(host.close(connection, Date.now()));
    });
    run(host.open(connection, code));
  }

  await new Promise<void>((done) => server.listen(port, done));
  const { port: actualPort } = server.address() as AddressInfo;

  return {
    url: `http://127.0.0.1:${actualPort}`,
    close: () =>
      new Promise((done) => {
        for (const timer of timers.values()) clearTimeout(timer);
        for (const ws of upgrades.clients) ws.terminate();
        upgrades.close();
        server.close(() => done());
      }),
  };
}

function reply(response: ServerResponse, status: number, text: string) {
  response.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' });
  response.end(text);
}

function randomWords() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)));
}

function randomToken() {
  return randomBytes(16).toString('hex');
}
