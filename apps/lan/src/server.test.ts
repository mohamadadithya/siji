import { defaultRules } from '@siji/engine';
import type { ServerMessage } from '@siji/protocol';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { WebSocket } from 'ws';
import { startLanServer, type LanServer } from './server';

let server: LanServer;
let webRoot: string;

beforeEach(async () => {
  webRoot = await mkdtemp(join(tmpdir(), 'siji-web-'));
  await writeFile(join(webRoot, 'index.html'), '<!doctype html><title>Siji</title>');
  await writeFile(join(webRoot, 'app.js'), 'console.log("siji")');
  server = await startLanServer({ port: 0, webRoot });
});

afterEach(() => server.close());

async function createRoom() {
  const response = await fetch(`${server.url}/api/rooms`, {
    method: 'POST',
    body: JSON.stringify({ rules: defaultRules, seats: 2 }),
  });
  expect(response.status).toBe(201);
  const { code } = (await response.json()) as { code: string };
  return code;
}

// A test client: collects what the server sends and waits for a matching message.
async function connect(code: string) {
  const socket = new WebSocket(`${server.url.replace('http', 'ws')}/parties/room/${code}`);
  const received: ServerMessage[] = [];
  const waiters: Array<() => void> = [];
  socket.on('message', (data) => {
    received.push(JSON.parse(String(data)) as ServerMessage);
    for (const wake of waiters.splice(0)) wake();
  });
  await new Promise((resolve, reject) => {
    socket.once('open', resolve);
    socket.once('error', reject);
  });

  async function next(match: (message: ServerMessage) => boolean): Promise<ServerMessage> {
    for (;;) {
      const index = received.findIndex(match);
      if (index !== -1) return received.splice(0, index + 1).at(-1) as ServerMessage;
      await new Promise<void>((resolve, reject) => {
        waiters.push(resolve);
        setTimeout(() => reject(new Error('No matching message')), 5_000);
      });
    }
  }

  return { send: (message: object) => socket.send(JSON.stringify(message)), next, socket };
}

const isState = (phase: string) => (message: ServerMessage) =>
  message.type === 'state' && message.view.phase === phase;

test('serves the web app, with every unknown page falling back to it', async () => {
  const page = await fetch(`${server.url}/room/ABCDE`);
  expect(page.status).toBe(200);
  expect(page.headers.get('content-type')).toContain('text/html');
  expect(await page.text()).toContain('<title>Siji</title>');
  const script = await fetch(`${server.url}/app.js`);
  expect(script.headers.get('content-type')).toContain('javascript');
});

test('files outside the web app are never served', async () => {
  const response = await fetch(`${server.url}/..%2f..%2fetc%2fpasswd`);
  expect(await response.text()).toContain('<title>Siji</title>');
});

test('the laptop opening localhost is sent to the network address, for the invite QR', async () => {
  const laptop = await startLanServer({ port: 0, webRoot, publicHost: '192.168.1.10:3000' });
  const response = await fetch(`${laptop.url}/buat-room`, { redirect: 'manual' });
  await laptop.close();
  expect(response.status).toBe(302);
  expect(response.headers.get('location')).toBe('http://192.168.1.10:3000/buat-room');
});

test('two players start a match, and a third can watch', async () => {
  const code = await createRoom();
  const adit = await connect(code);
  adit.send({ type: 'join', name: 'Adit' });
  expect(await adit.next((m) => m.type === 'welcome')).toMatchObject({ seat: 0 });
  await adit.next(isState('lobby'));

  const rani = await connect(code);
  rani.send({ type: 'join', name: 'Rani' });
  expect(await adit.next(isState('turn'))).toMatchObject({ names: ['Adit', 'Rani'] });

  const budi = await connect(code);
  budi.send({ type: 'watch' });
  const watched = await budi.next((m) => m.type === 'spectate');
  expect(watched).toMatchObject({ view: { phase: 'turn', handCounts: [7, 7] } });
  expect(await adit.next((m) => m.type === 'state' && m.spectators === 1)).toBeTruthy();
});

test('a dropped player pauses the game and returns to the same seat', async () => {
  const code = await createRoom();
  const adit = await connect(code);
  adit.send({ type: 'join', name: 'Adit' });
  await adit.next(isState('lobby'));
  const rani = await connect(code);
  rani.send({ type: 'join', name: 'Rani' });
  const welcome = await rani.next((m) => m.type === 'welcome');
  await adit.next(isState('turn'));

  rani.socket.close();
  await adit.next(isState('paused'));
  const back = await connect(code);
  back.send({ type: 'join', name: 'Rani', token: welcome.type === 'welcome' && welcome.token });
  expect(await back.next((m) => m.type === 'welcome')).toMatchObject({ seat: 1 });
  await adit.next(isState('turn'));
});

test('a code without a room and a malformed message are refused', async () => {
  const lost = await connect('ZZZZZ');
  expect(await lost.next((m) => m.type === 'error')).toEqual({
    type: 'error',
    code: 'room_not_found',
  });
  const code = await createRoom();
  const adit = await connect(code);
  adit.send({ type: 'fly' });
  expect(await adit.next((m) => m.type === 'error')).toEqual({
    type: 'error',
    code: 'bad_message',
  });
});

test('invalid rules are refused before any room exists', async () => {
  const response = await fetch(`${server.url}/api/rooms`, {
    method: 'POST',
    body: JSON.stringify({ rules: { match: 'forever' }, seats: 2 }),
  });
  expect(response.status).toBe(400);
});
