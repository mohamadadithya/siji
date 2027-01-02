import { chooseMove } from '@siji/bot';
import { defaultRules } from '@siji/engine';
import { pingText } from '@siji/protocol';
import { cleanupDelay } from '@siji/room/rules';
import { expect, test } from 'vitest';
import { createRoomHost } from './host';

const seed = [1, 2, 3, 4];
const fresh = [5, 6, 7, 8];
const body = JSON.stringify({ rules: defaultRules, seats: 2 });

test('random values come from the caller, and the result is a list of commands', () => {
  const host = createRoomHost();
  const created = host.create(body, { code: 'ABCDE', seed, now: 0 });
  expect(created).toEqual({
    ok: true,
    commands: [
      { type: 'save', room: 'ABCDE', record: expect.objectContaining({ names: [null, null] }) },
      { type: 'alarm', room: 'ABCDE', at: cleanupDelay },
    ],
  });
  expect(host.create(body, { code: 'ABCDE', seed, now: 0 })).toEqual({ ok: false });

  expect(host.open(1, 'ABCDE')).toEqual([]);
  const joined = host.receive(1, JSON.stringify({ type: 'join', name: 'Adit' }), {
    now: 10,
    token: '0123456789abcdef0123456789abcdef',
    fresh,
  });
  expect(joined).toContainEqual({
    type: 'send',
    connection: 1,
    message: { type: 'welcome', token: '0123456789abcdef0123456789abcdef', seat: 0 },
  });
  expect(joined).toContainEqual({ type: 'alarm', room: 'ABCDE', at: null });
});

test('an unknown room is refused, and an expired room closes its connections', () => {
  const host = createRoomHost();
  expect(host.open(1, 'ZZZZZ')).toEqual([
    { type: 'send', connection: 1, message: { type: 'error', code: 'room_not_found' } },
    { type: 'close', connection: 1, code: 1008, reason: 'room_not_found' },
  ]);

  host.create(body, { code: 'ABCDE', seed, now: 0 });
  host.open(2, 'ABCDE');
  expect(host.alarm('ABCDE', cleanupDelay, fresh)).toEqual([
    { type: 'save', room: 'ABCDE', record: null },
    { type: 'close', connection: 2, code: 1001, reason: 'room closed' },
  ]);
  expect(host.has('ABCDE')).toBe(false);
});

test('the room list names the seated players and who of them is online', () => {
  const host = createRoomHost();
  expect(host.rooms()).toEqual([]);
  host.create(body, { code: 'ABCDE', seed, now: 0 });
  host.open(1, 'ABCDE');
  host.receive(1, JSON.stringify({ type: 'join', name: 'Adit' }), { now: 10, token: 'a', fresh });
  expect(host.rooms()[0]?.status).toBe('waiting');
  host.open(2, 'ABCDE');
  host.receive(2, JSON.stringify({ type: 'join', name: 'Rani' }), { now: 20, token: 'r', fresh });
  host.close(2, 30);
  expect(host.rooms()).toEqual([
    {
      code: 'ABCDE',
      status: 'paused',
      seats: 2,
      players: [
        { name: 'Adit', seat: 0, online: true },
        { name: 'Rani', seat: 1, online: false },
      ],
      spectators: 0,
    },
  ]);
});

test('every change is saved before anything is sent, and a saved room can be brought back', () => {
  const host = createRoomHost();
  host.create(body, { code: 'ABCDE', seed, now: 0 });
  host.open(1, 'ABCDE');
  const joined = host.receive(1, JSON.stringify({ type: 'join', name: 'Adit' }), {
    now: 10,
    token: '0123456789abcdef0123456789abcdef',
    fresh,
  });
  const saved = joined.findIndex((command) => command.type === 'save');
  expect(saved).toBeGreaterThanOrEqual(0);
  expect(joined.findIndex((command) => command.type === 'send')).toBeGreaterThan(saved);
  const command = joined[saved];
  if (command?.type !== 'save' || command.record === null) throw new Error('No saved room');

  // A new host, as after the WebView that ran the old one died.
  const restored = createRoomHost();
  expect(restored.restore('ABCDE', command.record)).toEqual([
    { type: 'alarm', room: 'ABCDE', at: null },
  ]);
  restored.open(7, 'ABCDE');
  const back = restored.receive(
    7,
    JSON.stringify({ type: 'join', name: 'Adit', token: '0123456789abcdef0123456789abcdef' }),
    {
      now: 20,
      token: 'unused',
      fresh,
    },
  );
  expect(back).toContainEqual({
    type: 'send',
    connection: 7,
    message: { type: 'welcome', token: '0123456789abcdef0123456789abcdef', seat: 0 },
  });
});

test('a team message reaches the team only, and a spectator can neither read nor write', () => {
  const host = createRoomHost();
  const teams = JSON.stringify({ rules: { ...defaultRules, teams: true }, seats: 4 });
  host.create(teams, { code: 'ABCDE', seed, now: 0 });
  const receive = (connection: number, message: object) =>
    host.receive(connection, JSON.stringify(message), {
      now: 10,
      token: String(connection).repeat(32),
      fresh,
    });
  for (const connection of [1, 2, 3, 4]) {
    host.open(connection, 'ABCDE');
    receive(connection, { type: 'join', name: `Pemain ${connection}` });
  }
  host.open(5, 'ABCDE');
  receive(5, { type: 'watch' });
  receive(1, { type: 'start' });

  const said = receive(1, { type: 'chat', text: '  Aku punya +4  ' });
  expect(said.map((command) => command.type)).toEqual(['save', 'alarm', 'send', 'send']);
  const message = { id: 1, seat: 0, name: 'Pemain 1', text: 'Aku punya +4', team: true };
  for (const connection of [1, 3]) {
    expect(said).toContainEqual({
      type: 'send',
      connection,
      message: { type: 'chat', messages: [message] },
    });
  }
  expect(receive(5, { type: 'chat', text: 'Halo' })).toEqual([
    { type: 'send', connection: 5, message: { type: 'error', code: 'illegal_action' } },
  ]);
});

test('the host closes the room: it is forgotten first, then everyone is told and sent away', () => {
  const host = createRoomHost();
  host.create(body, { code: 'ABCDE', seed, now: 0 });
  const receive = (connection: number, message: object) =>
    host.receive(connection, JSON.stringify(message), {
      now: 10,
      token: String(connection).repeat(32),
      fresh,
    });
  for (const connection of [1, 2, 3]) host.open(connection, 'ABCDE');
  receive(1, { type: 'join', name: 'Adit' });
  receive(2, { type: 'join', name: 'Rani' });
  receive(3, { type: 'watch' });
  expect(receive(2, { type: 'close' })).toEqual([
    { type: 'send', connection: 2, message: { type: 'error', code: 'illegal_action' } },
  ]);

  const closed = receive(1, { type: 'close' });
  expect(closed.slice(0, 2)).toEqual([
    { type: 'save', room: 'ABCDE', record: null },
    { type: 'alarm', room: 'ABCDE', at: null },
  ]);
  for (const connection of [1, 2, 3]) {
    const message = { type: 'error', code: 'room_closed' };
    expect(closed).toContainEqual({ type: 'send', connection, message });
  }
  expect(host.has('ABCDE')).toBe(false);
  expect(host.close(2, 20)).toEqual([]);
});

test('a room for adults refuses players and spectators who did not confirm their age', () => {
  const host = createRoomHost();
  const adults = JSON.stringify({ rules: { ...defaultRules, adult: true }, seats: 2 });
  host.create(adults, { code: 'ABCDE', seed, now: 0 });
  const receive = (connection: number, message: object) => {
    host.open(connection, 'ABCDE');
    return host.receive(connection, JSON.stringify(message), {
      now: 10,
      token: 'a'.repeat(32),
      fresh,
    });
  };
  const refusal = { type: 'error', code: 'adult_room' };
  for (const [connection, message] of [
    [1, { type: 'join', name: 'Adit' }],
    [2, { type: 'watch' }],
  ] as const) {
    expect(receive(connection, message)).toContainEqual({
      type: 'send',
      connection,
      message: refusal,
    });
    expect(JSON.stringify(receive(connection + 2, { ...message, adult: true }))).not.toContain(
      'adult_room',
    );
  }
});

test('the fresh words of every message and alarm end up in the generator of the room', () => {
  const generatorAfter = (words: number[], event: 'message' | 'alarm') => {
    const host = createRoomHost();
    host.create(body, { code: 'ABCDE', seed, now: 0 });
    host.open(1, 'ABCDE');
    const join = JSON.stringify({ type: 'join', name: 'Adit' });
    const commands =
      event === 'message'
        ? host.receive(1, join, { now: 10, token: 'a', fresh: words })
        : host.alarm('ABCDE', 10, words);
    const saved = commands.find((command) => command.type === 'save');
    return saved?.type === 'save' ? saved.record?.game.rngState : undefined;
  };
  for (const event of ['message', 'alarm'] as const) {
    expect(generatorAfter([1, 0, 0, 0], event)).toHaveLength(4);
    expect(generatorAfter([1, 0, 0, 0], event)).not.toEqual(generatorAfter([2, 0, 0, 0], event));
  }
});

test('every move of a bot reaches the players, also one without events', () => {
  const host = createRoomHost();
  const rules = { ...defaultRules, game: 'ngitung' };
  host.create(JSON.stringify({ rules, seats: 3 }), { code: 'ABCDE', seed, now: 0 });
  host.open(1, 'ABCDE');
  let now = 0;
  const say = (message: object) =>
    host.receive(1, JSON.stringify(message), { now, token: 'a', fresh });
  say({ type: 'join', name: 'Adit' });
  say({ type: 'bots', level: 'hard' });
  let commands = say({ type: 'start' });
  const moves = { bot: 0, silent: 0 };
  for (let step = 0; step < 300; step++) {
    const sent = commands.find((command) => command.type === 'send');
    const state = sent?.type === 'send' ? sent.message : undefined;
    if (state?.type !== 'state') throw new Error(`Nothing sent after ${step} steps`);
    if (state.events.length === 0) moves.silent++;
    if (state.view.phase === 'matchOver') commands = say({ type: 'next' });
    else if (state.view.turn === 0) {
      commands = say({ ...chooseMove(state.view, 'hard', Math.random), rev: state.rev });
    } else {
      const alarm = commands.find((command) => command.type === 'alarm');
      now = (alarm?.type === 'alarm' ? alarm.at : null) ?? now;
      commands = host.alarm('ABCDE', now, fresh);
      moves.bot++;
    }
  }
  expect(moves.bot).toBeGreaterThan(50);
  expect(moves.silent).toBeGreaterThan(0);
});

test('a heartbeat is answered, and changes nothing', () => {
  const host = createRoomHost();
  host.create(body, { code: 'ABCDE', seed, now: 0 });
  host.open(1, 'ABCDE');
  expect(host.receive(1, pingText, { now: 10, token: '', fresh })).toEqual([
    { type: 'send', connection: 1, message: { type: 'pong' } },
  ]);
});
