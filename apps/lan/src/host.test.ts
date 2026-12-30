import { defaultRules } from '@siji/engine';
import { cleanupDelay } from '@siji/room/rules';
import { expect, test } from 'vitest';
import { createRoomHost } from './host';

const seed = [1, 2, 3, 4];
const body = JSON.stringify({ rules: defaultRules, seats: 2 });

test('random values come from the caller, and the result is a list of commands', () => {
  const host = createRoomHost();
  const created = host.create(body, { code: 'ABCDE', seed, now: 0 });
  expect(created).toEqual({
    ok: true,
    commands: [{ type: 'alarm', room: 'ABCDE', at: cleanupDelay }],
  });
  expect(host.create(body, { code: 'ABCDE', seed, now: 0 })).toEqual({ ok: false });

  expect(host.open(1, 'ABCDE')).toEqual([]);
  const joined = host.receive(1, JSON.stringify({ type: 'join', name: 'Adit' }), {
    now: 10,
    token: 'token-adit',
  });
  expect(joined).toContainEqual({
    type: 'send',
    connection: 1,
    message: { type: 'welcome', token: 'token-adit', seat: 0 },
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
  expect(host.alarm('ABCDE', cleanupDelay)).toEqual([
    { type: 'close', connection: 2, code: 1001, reason: 'room closed' },
  ]);
  expect(host.has('ABCDE')).toBe(false);
});

test('the room list names the seated players and who of them is online', () => {
  const host = createRoomHost();
  expect(host.rooms()).toEqual([]);
  host.create(body, { code: 'ABCDE', seed, now: 0 });
  host.open(1, 'ABCDE');
  host.receive(1, JSON.stringify({ type: 'join', name: 'Adit' }), { now: 10, token: 'a' });
  expect(host.rooms()[0]?.status).toBe('waiting');
  host.open(2, 'ABCDE');
  host.receive(2, JSON.stringify({ type: 'join', name: 'Rani' }), { now: 20, token: 'r' });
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
