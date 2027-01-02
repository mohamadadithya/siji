import { defaultRules } from '@siji/engine';
import { pingText, pongText, type ServerMessage } from '@siji/protocol';
import { runInDurableObject } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { expect, test } from 'vitest';
import type { RoomServer } from './index';

const rules = defaultRules;

// Each test client comes from an address of its own, unless a test shares one on purpose, so
// the per-address limits of one test do not reach another.
const newAddress = () =>
  `10.0.${Math.floor(Math.random() * 256)}.${Math.floor(Math.random() * 256)}`;

function postRoom(address = newAddress(), chosen = rules) {
  return exports.default.fetch('http://room.test/api/rooms', {
    method: 'POST',
    headers: { 'CF-Connecting-IP': address },
    body: JSON.stringify({ rules: chosen, seats: 2 }),
  });
}

async function createRoom(chosen = rules) {
  const response = await postRoom(newAddress(), chosen);
  expect(response.status).toBe(201);
  const { code } = await response.json<{ code: string }>();
  return code;
}

// A test client: collects what the server sends and waits for a matching message.
async function connect(code: string, address = newAddress()) {
  const response = await exports.default.fetch(`http://room.test/parties/room/${code}`, {
    headers: { Upgrade: 'websocket', 'CF-Connecting-IP': address },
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

test('one address that keeps trying to enter is refused for a while, others are not', async () => {
  const guesser = '10.1.1.1';
  const codes: string[] = [];
  for (let attempt = 0; attempt < 100 && !codes.includes('rate_limited'); attempt++) {
    const client = await connect('ZZZZZ', guesser);
    const refusal = await client.next((m) => m.type === 'error');
    if (refusal.type === 'error') codes.push(refusal.code);
  }
  expect(codes.at(-1)).toBe('rate_limited');
  expect(codes.slice(0, 10)).toEqual(Array.from({ length: 10 }, () => 'room_not_found'));
  const other = await connect('ZZZZZ');
  expect(await other.next((m) => m.type === 'error')).toEqual({
    type: 'error',
    code: 'room_not_found',
  });
});

test('one address can only create so many rooms in a row', async () => {
  const address = '10.2.2.2';
  const statuses: number[] = [];
  for (let attempt = 0; attempt < 50 && !statuses.includes(429); attempt++) {
    statuses.push((await postRoom(address)).status);
  }
  expect(statuses.at(-1)).toBe(429);
  expect(statuses.slice(0, 5)).toEqual([201, 201, 201, 201, 201]);
  expect((await postRoom()).status).toBe(201);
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

async function startedRoom() {
  const code = await createRoom();
  const adit = await connect(code);
  adit.send({ type: 'join', name: 'Adit' });
  await adit.next(isState('lobby'));
  const rani = await connect(code);
  rani.send({ type: 'join', name: 'Rani' });
  await adit.next(isState('turn'));
  return { code, adit, rani };
}

const isSpectate = (message: ServerMessage) => message.type === 'spectate';

test('a full room can be watched, without any hand, and players see the count', async () => {
  const { code, adit } = await startedRoom();
  const budi = await connect(code);
  budi.send({ type: 'watch' });
  const watched = await budi.next(isSpectate);
  expect(watched).toMatchObject({ names: ['Adit', 'Rani'], view: { phase: 'turn' } });
  if (watched.type !== 'spectate') throw new Error('Not a spectator state');
  expect(watched.view.handCounts).toEqual([7, 7]);
  expect(watched.view).not.toHaveProperty('hand');
  expect(await adit.next((m) => m.type === 'state' && m.spectators === 1)).toBeTruthy();
});

test('a spectator cannot move, and leaving does not pause the game', async () => {
  const { code, adit } = await startedRoom();
  const budi = await connect(code);
  budi.send({ type: 'watch' });
  const watched = await budi.next(isSpectate);
  if (watched.type !== 'spectate') throw new Error('Not a spectator state');
  budi.send({ type: 'draw', rev: watched.rev });
  expect(await budi.next((m) => m.type === 'error')).toEqual({
    type: 'error',
    code: 'illegal_action',
  });
  budi.send({ type: 'join', name: 'Budi' });
  expect(await budi.next((m) => m.type === 'error')).toEqual({
    type: 'error',
    code: 'illegal_action',
  });
  await adit.next((m) => m.type === 'state' && m.spectators === 1);
  budi.close();
  const after = await adit.next((m) => m.type === 'state' && m.spectators === undefined);
  expect(after).toMatchObject({ view: { phase: 'turn' } });
});

test('a room takes twenty spectators at most', async () => {
  const { code } = await startedRoom();
  for (let count = 0; count < 20; count++) {
    const spectator = await connect(code);
    spectator.send({ type: 'watch' });
    await spectator.next(isSpectate);
  }
  const late = await connect(code);
  late.send({ type: 'watch' });
  expect(await late.next((m) => m.type === 'error')).toEqual({
    type: 'error',
    code: 'spectators_full',
  });
});

test('a chat message reaches both players, and a player who reconnects gets it again', async () => {
  const code = await createRoom();
  const adit = await connect(code);
  adit.send({ type: 'join', name: 'Adit' });
  expect(await adit.next((m) => m.type === 'chat')).toEqual({ type: 'chat', messages: [] });
  const rani = await connect(code);
  rani.send({ type: 'join', name: 'Rani' });
  const welcome = await rani.next((m) => m.type === 'welcome');
  await rani.next((m) => m.type === 'chat');
  adit.send({ type: 'chat', text: 'Ayo main!' });
  const messages = [{ id: 1, seat: 0, name: 'Adit', text: 'Ayo main!', team: false }];
  expect(await rani.next((m) => m.type === 'chat')).toEqual({ type: 'chat', messages });
  expect(await adit.next((m) => m.type === 'chat')).toEqual({ type: 'chat', messages });

  rani.close();
  const back = await connect(code);
  back.send({ type: 'join', name: 'Rani', token: welcome.type === 'welcome' && welcome.token });
  expect(await back.next((m) => m.type === 'chat')).toEqual({ type: 'chat', messages });
});

test('only the host closes the room, and then everyone is sent away for good', async () => {
  const code = await createRoom();
  const adit = await connect(code);
  adit.send({ type: 'join', name: 'Adit' });
  await adit.next((m) => m.type === 'welcome');
  const rani = await connect(code);
  rani.send({ type: 'join', name: 'Rani' });
  await rani.next((m) => m.type === 'welcome');
  rani.send({ type: 'close' });
  expect(await rani.next((m) => m.type === 'error')).toMatchObject({ code: 'illegal_action' });

  adit.send({ type: 'close' });
  for (const player of [adit, rani]) {
    expect(await player.next((m) => m.type === 'error')).toMatchObject({ code: 'room_closed' });
  }
  const late = await connect(code);
  expect(await late.next((m) => m.type === 'error')).toMatchObject({ code: 'room_not_found' });
});

test('Siji Ngitung is played over the connection, and a match of three cards is malformed', async () => {
  const code = await createRoom({ ...rules, game: 'ngitung' });
  const players = [await connect(code), await connect(code)];
  for (const player of players) {
    player.send({ type: 'join', name: 'P' });
    await player.next((m) => m.type === 'welcome');
  }
  const [adit, rani] = players;
  if (!adit || !rani) throw new Error('expected two players');
  const dealt = await adit.next(isState('turn'));
  if (dealt.type !== 'state') throw new Error('expected a state');
  expect(dealt.view.shelf).toHaveLength(2);
  const mover = dealt.view.turn === 0 ? adit : rani;
  const waiting = dealt.view.turn === 0 ? rani : adit;

  const cardIds = ['koral-1-a', 'koral-1-b', 'koral-1-c'];
  mover.send({ type: 'match', targetId: 'koral-3-a', cardIds, rev: dealt.rev });
  expect(await mover.next((m) => m.type === 'error')).toMatchObject({ code: 'bad_message' });

  mover.send({ type: 'draw', rev: dealt.rev });
  mover.send({ type: 'endTurn', rev: dealt.rev + 1 });
  const placing = await mover.next(isState('place'));
  if (placing.type !== 'state') throw new Error('expected a state');
  const cardId = placing.view.hand[0]?.id;
  mover.send({ type: 'place', cardId, rev: placing.rev });
  const placed = await waiting.next(
    (m) => m.type === 'state' && m.events.some((event) => event.type === 'placed'),
  );
  expect(placed.type === 'state' && placed.view.shelf.at(-1)?.card.id).toBe(cardId);
});

test('Siji Nolak is played over the connection, and refusing without a plate is malformed', async () => {
  const code = await createRoom({ ...rules, game: 'nolak' });
  const players = [await connect(code), await connect(code)];
  for (const player of players) {
    player.send({ type: 'join', name: 'P' });
    await player.next((m) => m.type === 'welcome');
  }
  const [adit, rani] = players;
  if (!adit || !rani) throw new Error('expected two players');
  const dealt = await adit.next(isState('turn'));
  if (dealt.type !== 'state') throw new Error('expected a state');
  expect(dealt.view.plates).toHaveLength(2);
  const mover = dealt.view.turn === 0 ? adit : rani;
  const waiting = dealt.view.turn === 0 ? rani : adit;

  mover.send({ type: 'refuse', rev: dealt.rev });
  expect(await mover.next((m) => m.type === 'error')).toMatchObject({ code: 'bad_message' });

  mover.send({ type: 'force', rev: dealt.rev });
  const forced = await waiting.next((m) => m.type === 'state' && m.view.forced);
  if (forced.type !== 'state') throw new Error('expected a state');
  const cardId = forced.view.plates[0]?.card.id;
  waiting.send({ type: 'take', cardId, rev: forced.rev });
  const taken = await mover.next(
    (m) => m.type === 'state' && m.events.some((event) => event.type === 'took'),
  );
  if (taken.type !== 'state') throw new Error('expected a state');
  expect(taken.view.taken[forced.view.turn]?.map(({ id }) => id)).toEqual([cardId]);
});

test('Siji-do is played over the connection, and its rooms have four seats at most', async () => {
  const racing = { ...rules, game: 'sijido' } as const;
  const tooBig = await exports.default.fetch('http://room.test/api/rooms', {
    method: 'POST',
    headers: { 'CF-Connecting-IP': newAddress() },
    body: JSON.stringify({ rules: racing, seats: 5 }),
  });
  expect(tooBig.status).toBe(400);

  const code = await createRoom(racing);
  const players = [await connect(code), await connect(code)];
  for (const player of players) {
    player.send({ type: 'join', name: 'P' });
    await player.next((m) => m.type === 'welcome');
  }
  const [adit, rani] = players;
  if (!adit || !rani) throw new Error('expected two players');
  const dealt = await adit.next(isState('turn'));
  if (dealt.type !== 'state') throw new Error('expected a state');
  adit.send({ type: 'move', pawn: 4, rev: dealt.rev });
  expect(await adit.next((m) => m.type === 'error')).toMatchObject({ code: 'bad_message' });

  // Only a 6 takes a pawn out, and any other roll passes the turn.
  let state = dealt;
  while (!state.view.race?.die) {
    const { rev, view } = state;
    (view.turn === 0 ? adit : rani).send({ type: 'roll', rev });
    const next = await adit.next((m) => m.type === 'state' && m.rev > rev);
    if (next.type !== 'state') throw new Error('expected a state');
    state = next;
  }
  const { turn } = state.view;
  (turn === 0 ? adit : rani).send({ type: 'move', pawn: 1, rev: state.rev });
  const moved = await (turn === 0 ? rani : adit).next(
    (m) => m.type === 'state' && m.events.some((event) => event.type === 'moved'),
  );
  if (moved.type !== 'state') throw new Error('expected a state');
  expect(moved.view.race?.pawns[turn]?.[1]).toEqual({ steps: 0 });
});

test('Siji Juragan is played over the connection, and no message can name an amount of coins', async () => {
  const trading = { ...rules, game: 'juragan' } as const;
  const tooBig = await exports.default.fetch('http://room.test/api/rooms', {
    method: 'POST',
    headers: { 'CF-Connecting-IP': newAddress() },
    body: JSON.stringify({ rules: trading, seats: 5 }),
  });
  expect(tooBig.status).toBe(400);

  const code = await createRoom(trading);
  const adit = await connect(code);
  const rani = await connect(code);
  for (const player of [adit, rani]) {
    player.send({ type: 'join', name: 'P' });
    await player.next((m) => m.type === 'welcome');
  }
  const dealt = await adit.next(isState('turn'));
  if (dealt.type !== 'state') throw new Error('expected a state');
  const [mover, waiting] = dealt.view.turn === 0 ? [adit, rani] : [rani, adit];
  const { rev } = dealt;
  const forged = [
    { type: 'buy', rev, price: 0 },
    { type: 'offerSwap', give: 0, take: 1, due: -50, rev },
    { type: 'sell', property: 20, rev },
    { type: 'answerSwap', accept: true },
  ];
  for (const message of forged) {
    mover.send(message);
    expect(await mover.next((m) => m.type === 'error')).toMatchObject({ code: 'bad_message' });
  }
  waiting.send({ type: 'roll', rev });
  expect(await waiting.next((m) => m.type === 'error')).toMatchObject({ code: 'not_your_turn' });

  mover.send({ type: 'roll', rev });
  const rolled = await waiting.next(
    (m) => m.type === 'state' && m.events.some((event) => event.type === 'rolledDice'),
  );
  if (rolled.type !== 'state') throw new Error('expected a state');
  expect(rolled.view.market?.cells[dealt.view.turn]).toBeGreaterThan(0);
});

test('every message stirs fresh randomness into the room', async () => {
  const code = await createRoom();
  const generator = () =>
    runInDurableObject(
      env.Room.get(env.Room.idFromName(code)),
      (room: RoomServer) => room.room?.game.rngState,
    );
  const adit = await connect(code);
  adit.send({ type: 'join', name: 'Adit' });
  await adit.next(isState('lobby'));
  const before = await generator();
  expect(before).toHaveLength(4);
  adit.send({ type: 'chat', text: 'Halo' });
  await adit.next((m) => m.type === 'chat' && m.messages.length > 0);
  expect(await generator()).not.toEqual(before);
});

test('the room answers a heartbeat, also without waking up', async () => {
  const code = await createRoom();
  const adit = await connect(code);
  adit.send(JSON.parse(pingText) as object);
  expect(await adit.next(({ type }) => type === 'pong')).toEqual(JSON.parse(pongText));
  const room = env.Room.get(env.Room.idFromName(code));
  await runInDurableObject(room, (_: RoomServer, state) => {
    expect(state.getWebSocketAutoResponse()?.request).toBe(pingText);
  });
  adit.close();
});
