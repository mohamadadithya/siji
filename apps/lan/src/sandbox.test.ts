import { defaultRules } from '@siji/engine';
import { roomCodePattern, type ServerMessage } from '@siji/protocol';
import { createContext, runInContext } from 'node:vm';
import { beforeAll, expect, test } from 'vitest';
import { bundleRoomHost } from './bundle';
import type { Command } from './host';
import type { HostEvent } from './sandbox';

let dispatch: (event: HostEvent) => unknown;

// A bare V8 context: no `crypto`, timers or Node APIs. The clock and Math.random throw, so the
// bundle can only use what the events carry, whatever engine runs it.
beforeAll(async () => {
  const context = createContext({});
  runInContext(
    'Date.now = Math.random = () => { throw new Error("no clock or randomness in the host"); };',
    context,
  );
  runInContext(await bundleRoomHost({ write: false }), context);
  dispatch = (event) => {
    const text = runInContext(`sijiHost.dispatch(${JSON.stringify(event)})`, context) as string;
    return JSON.parse(text);
  };
});

const messagesTo = (commands: Command[], connection: number): ServerMessage[] =>
  commands.flatMap((command) =>
    command.type === 'send' && command.connection === connection ? [command.message] : [],
  );

test('the context has none of the APIs the sandbox lacks', () => {
  const context = createContext({});
  expect(runInContext('typeof crypto + typeof setTimeout + typeof require', context)).toBe(
    'undefinedundefinedundefined',
  );
});

const bytes = (count: number, start: number) =>
  Array.from({ length: count }, (_, index) => (start + index) % 256);

test('two players start a match through the bundle alone', () => {
  const body = JSON.stringify({ rules: defaultRules, seats: 2 });
  const created = dispatch({ type: 'create', body, random: bytes(64, 0), now: 0 }) as {
    code: string;
  };
  expect(created).toEqual({
    ok: true,
    code: expect.stringMatching(roomCodePattern),
    commands: [
      { type: 'save', room: created.code, record: expect.any(Object) },
      { type: 'alarm', room: created.code, at: expect.any(Number) },
    ],
  });
  // The same bytes give the same code, so the second room skips past it.
  const second = dispatch({ type: 'create', body, random: bytes(64, 0), now: 0 }) as {
    code: string;
  };
  expect(second.code).not.toBe(created.code);

  dispatch({ type: 'open', connection: 1, code: created.code });
  dispatch({ type: 'open', connection: 2, code: created.code });
  const join = (connection: number, name: string, start: number) =>
    dispatch({
      type: 'receive',
      connection,
      text: JSON.stringify({ type: 'join', name }),
      random: bytes(16, start),
      now: 10,
    }) as Command[];

  expect(messagesTo(join(1, 'Adit', 0), 1)).toContainEqual({
    type: 'welcome',
    token: '000102030405060708090a0b0c0d0e0f',
    seat: 0,
  });
  const started = join(2, 'Rani', 16);
  expect(messagesTo(started, 1)).toContainEqual(
    expect.objectContaining({ type: 'state', view: expect.objectContaining({ phase: 'turn' }) }),
  );
  expect(messagesTo(started, 2)[0]).toEqual({
    type: 'welcome',
    token: '101112131415161718191a1b1c1d1e1f',
    seat: 1,
  });
});
