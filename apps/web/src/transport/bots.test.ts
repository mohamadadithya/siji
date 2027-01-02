import { chooseMove, type Level } from '@siji/bot';
import { defaultRules, type Card, type GameState, type Rules } from '@siji/engine';
import { botTimes, type ClientMessage, type ServerMessage } from '@siji/protocol';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { strings } from '../strings';
import { createLocalTransport, type LocalMatch } from './local';

type StateMessage = Extract<ServerMessage, { type: 'state' }>;

function start(rules: Partial<Rules>, bots: Level, saved?: LocalMatch) {
  const states: StateMessage[] = [];
  const saves: LocalMatch[] = [];
  const transport = createLocalTransport({
    names: ['Adit', ...strings.bots.cast.slice(0, 2)],
    rules: { ...defaultRules, ...rules },
    rngState: [1, 2, 3, 4],
    bots,
    saved,
    onSave: (match) => saves.push(match),
  });
  transport.subscribe((message) => {
    if (message.type === 'state') states.push(message);
  });
  const last = () => {
    const message = states.at(-1);
    if (!message) throw new Error('No state yet');
    return message;
  };
  return { transport, states, saves, last };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe.each(['siji', 'ngitung', 'nolak', 'juragan'] as const)('%s against bots', (game) => {
  test('is played to the end from the seat of the person, without a hand-over', () => {
    const { transport, states, last } = start({ game }, 'normal');
    for (let step = 0; step < 3_000 && last().view.phase !== 'matchOver'; step++) {
      const { view } = last();
      if (view.turn === 0) transport.send(chooseMove(view, 'hard', Math.random) as ClientMessage);
      else vi.advanceTimersByTime(5_000);
    }
    expect(last().view.phase).toBe('matchOver');
    expect(states.every(({ view, covered }) => view.seat === 0 && !covered)).toBe(true);
  });
});

const card = (id: string, value: number): Card => ({
  id,
  color: 'laut',
  face: { kind: 'number', value },
});

// One player has just played their second to last card, and a bot is on turn.
function oneCardLeft(late: 0 | 1): LocalMatch {
  const { saves, transport } = start({}, 'hard');
  transport.close();
  const saved = saves[0];
  if (!saved) throw new Error('Nothing saved');
  const state: GameState = {
    ...saved.state,
    phase: 'turn',
    turn: late === 0 ? 1 : 2,
    catchable: late,
    hands: [0, 1, 2].map((seat) =>
      seat === late ? [card('last', 1)] : [2, 3, 4].map((value) => card(`${seat}-${value}`, value)),
    ),
  };
  return { ...saved, state };
}

const eventsOf = (states: StateMessage[]) =>
  states.flatMap(({ events }) => events.map(({ type }) => type));

test('a bot that knows better catches the person who forgot "Siji!", but not at once', () => {
  const { states } = start({}, 'hard', oneCardLeft(0));
  vi.advanceTimersByTime(botTimes.catch[0] - 1);
  expect(eventsOf(states)).toEqual([]);
  vi.advanceTimersByTime(botTimes.catch[1] - botTimes.catch[0] + 1);
  expect(eventsOf(states)).toContain('caught');
});

test('the person can still say it in time', () => {
  const { transport, states } = start({}, 'hard', oneCardLeft(0));
  vi.advanceTimersByTime(botTimes.catch[0] - 1);
  transport.send({ type: 'call' });
  vi.advanceTimersByTime(botTimes.catch[1]);
  expect(eventsOf(states)).toContain('called');
  expect(eventsOf(states)).not.toContain('caught');
});

test('a bot that forgets leaves the person time to catch it', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.99);
  const { transport, states } = start({}, 'easy', { ...oneCardLeft(1), bots: 'easy' });
  vi.advanceTimersByTime(botTimes.forgotten[0] - 1);
  expect(eventsOf(states)).toEqual([]);
  transport.send({ type: 'catch' });
  expect(eventsOf(states)).toContain('caught');
});

test('a saved match goes on against the same bots', () => {
  const saved = oneCardLeft(1);
  expect(saved.bots).toBe('hard');
  const { states } = start({}, 'easy', saved);
  vi.advanceTimersByTime(botTimes.call[1]);
  expect(eventsOf(states)).toEqual(['called']);
});
