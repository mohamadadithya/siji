import type { ServerMessage } from '@siji/protocol';
import { exports } from 'cloudflare:workers';
import { expect, test } from 'vitest';

const rules = { match: 'one', stack: false, challenge: false, drawUntil: false, timer: 0 };

async function createRoom() {
  const response = await exports.default.fetch('http://room.test/api/rooms', {
    method: 'POST',
    body: JSON.stringify({ rules }),
  });
  expect(response.status).toBe(201);
  const { code } = await response.json<{ code: string }>();
  return code;
}

// A test client: collects what the server sends and waits for a matching message.
async function connect(code: string) {
  const response = await exports.default.fetch(`http://room.test/parties/room/${code}`, {
    headers: { Upgrade: 'websocket' },
  });
  const socket = response.webSocket;
  if (!socket) throw new Error(`No WebSocket, status ${response.status}`);
  socket.accept();
  const received: ServerMessage[] = [];
  const waiters: Array<() => void> = [];
  socket.addEventListener('message', (event) => {
    received.push(JSON.parse(String(event.data)) as ServerMessage);
    for (const wake of waiters.splice(0)) wake();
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

  return {
    send: (message: object) => socket.send(JSON.stringify(message)),
    next,
    close: () => socket.close(1000, 'test'),
  };
}

const isState = (phase: string) => (message: ServerMessage) =>
  message.type === 'state' && message.view.phase === phase;

test('a created room starts when the second player joins', async () => {
  const code = await createRoom();
  expect(code).toMatch(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{5}$/);

  const adit = await connect(code);
  adit.send({ type: 'join', name: 'Adit' });
  expect(await adit.next((m) => m.type === 'welcome')).toMatchObject({ seat: 0 });
  await adit.next(isState('lobby'));

  const rani = await connect(code);
  rani.send({ type: 'join', name: 'Rani' });
  expect(await rani.next((m) => m.type === 'welcome')).toMatchObject({ seat: 1 });
  const state = await adit.next(isState('turn'));
  expect(state).toMatchObject({ names: ['Adit', 'Rani'] });
});

test('a dropped player pauses the game and returns to the same seat with the token', async () => {
  const code = await createRoom();
  const adit = await connect(code);
  adit.send({ type: 'join', name: 'Adit' });
  const rani = await connect(code);
  rani.send({ type: 'join', name: 'Rani' });
  const welcome = await rani.next((m) => m.type === 'welcome');
  if (welcome.type !== 'welcome') throw new Error('expected welcome');
  await adit.next(isState('turn'));

  rani.close();
  const paused = await adit.next(isState('paused'));
  expect(paused.type === 'state' && paused.deadline).toBeGreaterThan(Date.now());

  const back = await connect(code);
  back.send({ type: 'join', token: welcome.token, name: 'Rani' });
  expect(await back.next((m) => m.type === 'welcome')).toMatchObject({ seat: 1 });
  await adit.next(isState('turn'));
});

test('a third player finds the room full', async () => {
  const code = await createRoom();
  for (const name of ['Adit', 'Rani']) {
    const player = await connect(code);
    player.send({ type: 'join', name });
    await player.next((m) => m.type === 'welcome');
  }
  const budi = await connect(code);
  budi.send({ type: 'join', name: 'Budi' });
  expect(await budi.next((m) => m.type === 'error')).toEqual({ type: 'error', code: 'room_full' });
});

test('a code without a room is refused', async () => {
  const stranger = await connect('ZZZZZ');
  expect(await stranger.next((m) => m.type === 'error')).toEqual({
    type: 'error',
    code: 'room_not_found',
  });
});

test('a malformed message is refused', async () => {
  const code = await createRoom();
  const player = await connect(code);
  player.send({ type: 'join', name: '' });
  expect(await player.next((m) => m.type === 'error')).toEqual({
    type: 'error',
    code: 'bad_message',
  });
});

test('a badly formed code never reaches a room', async () => {
  const response = await exports.default.fetch('http://room.test/parties/room/abc', {
    headers: { Upgrade: 'websocket' },
  });
  expect(response.status).toBe(404);
});

test('an unknown path responds with 404', async () => {
  expect((await exports.default.fetch('http://room.test/unknown')).status).toBe(404);
});

test('rooms can only be created with POST', async () => {
  expect((await exports.default.fetch('http://room.test/api/rooms')).status).toBe(405);
});

test('invalid rules are refused before any room exists', async () => {
  const response = await exports.default.fetch('http://room.test/api/rooms', {
    method: 'POST',
    body: JSON.stringify({ rules: { match: 'forever' } }),
  });
  expect(response.status).toBe(400);
});
