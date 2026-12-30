import { defaultRules } from '@siji/engine';
import type { ServerMessage } from '@siji/protocol';
import { createContext, runInContext } from 'node:vm';
import { beforeAll, expect, test } from 'vitest';
import { bundleRoomHost } from './bundle';
import type { Command } from './host';
import type { HostEvent } from './sandbox';

let dispatch: (event: HostEvent) => unknown;

// A bare V8 context, like Android's JavaScriptSandbox: no `crypto`, timers or Node APIs. The
// clock and Math.random throw, so the bundle can only use what the events carry.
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

test('two players start a match through the bundle alone', () => {
  const body = JSON.stringify({ rules: defaultRules, seats: 2 });
  expect(dispatch({ type: 'has', code: 'ABCDE' })).toBe(false);
  expect(dispatch({ type: 'create', body, code: 'ABCDE', seed: [1, 2, 3, 4], now: 0 })).toEqual({
    ok: true,
    commands: [{ type: 'alarm', room: 'ABCDE', at: expect.any(Number) }],
  });
  expect(dispatch({ type: 'has', code: 'ABCDE' })).toBe(true);

  dispatch({ type: 'open', connection: 1, code: 'ABCDE' });
  dispatch({ type: 'open', connection: 2, code: 'ABCDE' });
  const join = (connection: number, name: string, token: string) =>
    dispatch({
      type: 'receive',
      connection,
      text: JSON.stringify({ type: 'join', name }),
      now: 10,
      token,
    }) as Command[];

  expect(messagesTo(join(1, 'Adit', 'token-adit'), 1)).toContainEqual({
    type: 'welcome',
    token: 'token-adit',
    seat: 0,
  });
  const started = join(2, 'Rani', 'token-rani');
  expect(messagesTo(started, 1)).toContainEqual(
    expect.objectContaining({ type: 'state', view: expect.objectContaining({ phase: 'turn' }) }),
  );
  expect(messagesTo(started, 2)[0]).toEqual({ type: 'welcome', token: 'token-rani', seat: 1 });
});
