import { chooseMove } from '@siji/bot';
import { defaultRules, marketMoves } from '@siji/engine';
import { roomCodePattern, type ServerMessage } from '@siji/protocol';
import { createContext, runInContext, type Context } from 'node:vm';
import { beforeAll, expect, test } from 'vitest';
import { bundleRoomHost } from './bundle';
import type { Command } from './host';
import type { HostEvent } from './sandbox';

let dispatch: (event: HostEvent) => unknown;
let context: Context;

// A bare V8 context: no `crypto`, timers or Node APIs. The clock and Math.random throw, so the
// bundle can only use what the events carry, whatever engine runs it. Only bots may use
// Math.random, for which move they make and when; never for cards or dice.
beforeAll(async () => {
  context = createContext({});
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
      random: bytes(32, start),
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

test('a dare is answered and judged through the bundle alone', () => {
  const body = JSON.stringify({ rules: { ...defaultRules, dare: 'together' }, seats: 3 });
  const created = dispatch({ type: 'create', body, random: bytes(64, 100), now: 0 }) as {
    code: string;
  };
  const receive = (connection: number, message: object) =>
    dispatch({
      type: 'receive',
      connection,
      text: JSON.stringify(message),
      random: bytes(32, connection),
      now: 10,
    }) as Command[];
  for (const connection of [11, 12, 13]) {
    dispatch({ type: 'open', connection, code: created.code });
    receive(connection, { type: 'join', name: `P${connection}` });
  }
  const saved = receive(11, { type: 'start' }).find((command) => command.type === 'save');
  if (saved?.type !== 'save' || !saved.record) throw new Error('No saved room');

  // The same room under another code, at the moment seat 1 has been dared by seat 0.
  const { record } = saved;
  const dare = { challenge: 7, from: 0 as const, votes: [null, null, null] };
  const game = { ...record.game, phase: 'dared' as const, turn: 1 as const, dare };
  dispatch({ type: 'restore', rooms: { DAREE: { ...record, game } } });
  let rev = 0;
  for (const [seat, connection] of [21, 22, 23].entries()) {
    dispatch({ type: 'open', connection, code: 'DAREE' });
    const joined = receive(connection, { type: 'join', name: 'P', token: record.tokens[seat] });
    for (const message of messagesTo(joined, connection)) {
      if (message.type === 'state') rev = message.rev;
    }
  }

  const answered = messagesTo(receive(22, { type: 'answerDare', brave: true, rev }), 23);
  expect(answered).toContainEqual(
    expect.objectContaining({ view: expect.objectContaining({ phase: 'judging' }) }),
  );
  // Seat 2 is the whole jury.
  const judged = messagesTo(receive(23, { type: 'vote', success: true, challenge: 7 }), 21);
  expect(judged).toContainEqual(
    expect.objectContaining({ view: expect.objectContaining({ phase: 'reward', turn: 1 }) }),
  );
});

test('a turn of Siji Ngitung is played through the bundle alone', () => {
  const body = JSON.stringify({ rules: { ...defaultRules, game: 'ngitung' }, seats: 2 });
  const { code } = dispatch({ type: 'create', body, random: bytes(64, 40), now: 0 }) as {
    code: string;
  };
  const receive = (connection: number, message: object) => {
    const commands = dispatch({
      type: 'receive',
      connection,
      text: JSON.stringify(message),
      random: bytes(32, connection),
      now: 10,
    }) as Command[];
    const state = messagesTo(commands, connection).findLast(({ type }) => type === 'state');
    if (state?.type !== 'state') throw new Error('No state came back');
    return state;
  };
  for (const connection of [31, 32]) dispatch({ type: 'open', connection, code });
  receive(31, { type: 'join', name: 'Adit' });
  const { view } = receive(32, { type: 'join', name: 'Rani' });
  const mover = view.turn === 0 ? 31 : 32;

  const drawn = receive(mover, { type: 'draw', rev: view.rev });
  const ended = receive(mover, { type: 'endTurn', rev: drawn.rev });
  expect(ended.view).toMatchObject({ phase: 'place', owed: 1 });
  const placed = receive(mover, {
    type: 'place',
    cardId: ended.view.hand[0]?.id,
    rev: ended.rev,
  });
  expect(placed.view).toMatchObject({ phase: 'turn', turn: 1 - view.turn });
  expect(placed.view.shelf).toHaveLength(3);
});

test('a turn of Siji Nolak is played through the bundle alone', () => {
  const body = JSON.stringify({ rules: { ...defaultRules, game: 'nolak' }, seats: 2 });
  const { code } = dispatch({ type: 'create', body, random: bytes(64, 50), now: 0 }) as {
    code: string;
  };
  const receive = (connection: number, message: object) => {
    const commands = dispatch({
      type: 'receive',
      connection,
      text: JSON.stringify(message),
      random: bytes(32, connection),
      now: 10,
    }) as Command[];
    const state = messagesTo(commands, connection).findLast(({ type }) => type === 'state');
    if (state?.type !== 'state') throw new Error('No state came back');
    return state;
  };
  for (const connection of [41, 42]) dispatch({ type: 'open', connection, code });
  receive(41, { type: 'join', name: 'Adit' });
  const { view } = receive(42, { type: 'join', name: 'Rani' });
  const [mover, waiting] = view.turn === 0 ? [41, 42] : [42, 41];
  const cardId = view.plates[0]?.card.id;

  const refused = receive(mover, { type: 'refuse', cardId, rev: view.rev });
  expect(refused.view).toMatchObject({ turn: 1 - view.turn, plates: [{ tea: 2 }, { tea: 1 }] });
  const taken = receive(waiting, { type: 'take', cardId, rev: refused.rev });
  expect(taken.view.tea[1 - view.turn]).toBe(9);
});

test('a turn of Siji-do is played through the bundle alone', () => {
  const body = JSON.stringify({ rules: { ...defaultRules, game: 'sijido' }, seats: 2 });
  const { code } = dispatch({ type: 'create', body, random: bytes(64, 60), now: 0 }) as {
    code: string;
  };
  const receive = (connection: number, message: object) => {
    const commands = dispatch({
      type: 'receive',
      connection,
      text: JSON.stringify(message),
      random: bytes(32, connection),
      now: 10,
    }) as Command[];
    const state = messagesTo(commands, connection).findLast(({ type }) => type === 'state');
    if (state?.type !== 'state') throw new Error('No state came back');
    return state;
  };
  for (const connection of [51, 52]) dispatch({ type: 'open', connection, code });
  receive(51, { type: 'join', name: 'Adit' });
  const { view } = receive(52, { type: 'join', name: 'Rani' });
  // Only a 6 takes a pawn out, and any other roll passes the turn.
  let state = { view, rev: view.rev };
  while (!state.view.race?.die) {
    state = receive(51 + state.view.turn, { type: 'roll', rev: state.rev });
  }
  const { turn } = state.view;
  const moved = receive(51 + turn, { type: 'move', pawn: 1, rev: state.rev });
  // The 6 also earns another roll.
  expect(moved.view).toMatchObject({ turn, race: { die: null } });
});

test('turns of Siji Juragan are played through the bundle alone', () => {
  const body = JSON.stringify({ rules: { ...defaultRules, game: 'juragan' }, seats: 2 });
  const { code } = dispatch({ type: 'create', body, random: bytes(64, 70), now: 0 }) as {
    code: string;
  };
  const receive = (connection: number, message: object) => {
    const commands = dispatch({
      type: 'receive',
      connection,
      text: JSON.stringify(message),
      random: bytes(32, connection),
      now: 10,
    }) as Command[];
    const state = messagesTo(commands, connection).findLast(({ type }) => type === 'state');
    if (state?.type !== 'state') throw new Error('No state came back');
    return state;
  };
  for (const connection of [61, 62]) dispatch({ type: 'open', connection, code });
  receive(61, { type: 'join', name: 'Adit' });
  let { view } = receive(62, { type: 'join', name: 'Rani' });
  for (let step = 0; step < 40 && view.market; step++) {
    const [move] = marketMoves(view.market, view.phase, view.turn);
    view = receive(61 + view.turn, { ...move, rev: view.rev }).view;
  }
  expect(view.market?.ledger.length).toBeGreaterThan(5);
});

test.each(['siji', 'ngitung', 'nolak', 'sijido', 'juragan'])(
  'one person plays %s to the end against bots through the bundle alone',
  (game) => {
    const throwing = runInContext('Math.random', context) as unknown;
    context.allowed = Math.random;
    runInContext('Math.random = allowed', context);
    const body = JSON.stringify({ rules: { ...defaultRules, game }, seats: 3 });
    let now = 0;
    const { code } = dispatch({ type: 'create', body, random: bytes(64, 50), now }) as {
      code: string;
    };
    dispatch({ type: 'open', connection: 31, code });
    const say = (message: object) =>
      dispatch({
        type: 'receive',
        connection: 31,
        text: JSON.stringify(message),
        random: Array.from({ length: 32 }, () => Math.floor(Math.random() * 256)),
        now,
      }) as Command[];
    say({ type: 'join', name: 'Adit' });
    say({ type: 'bots', level: 'normal' });
    let commands = say({ type: 'start' });
    let phase = '';
    for (let step = 0; step < 20_000 && phase !== 'matchOver'; step++) {
      const state = messagesTo(commands, 31).at(-1);
      if (state?.type !== 'state') throw new Error(`Nothing sent: ${JSON.stringify(state)}`);
      const { view, rev } = state;
      phase = view.phase;
      if (phase === 'matchOver') break;
      if (view.turn === view.seat && !view.out[view.seat]) {
        commands = say({ ...chooseMove(view, 'normal', Math.random), rev });
        continue;
      }
      const alarm = commands.find((command) => command.type === 'alarm');
      if (alarm?.type !== 'alarm' || alarm.at === null) throw new Error('A bot has no alarm');
      now = alarm.at;
      commands = dispatch({
        type: 'alarm',
        room: code,
        random: Array.from({ length: 16 }, () => Math.floor(Math.random() * 256)),
        now,
      }) as Command[];
    }
    expect(phase).toBe('matchOver');
    context.allowed = throwing;
    runInContext('Math.random = allowed', context);
  },
  30_000,
);
