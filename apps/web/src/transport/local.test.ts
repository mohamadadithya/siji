import {
  defaultRules,
  marketMoves,
  matchesFor,
  playableCardIds,
  raceMoves,
  type Rules,
} from '@siji/engine';
import type { ServerMessage } from '@siji/protocol';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  callTime,
  createLocalTransport,
  extraCardDelay,
  handOverDelay,
  verdictTime,
  type LocalMatch,
} from './local';
import type { TransportMessage } from './transport';

type StateMessage = Extract<ServerMessage, { type: 'state' }>;
const rules: Rules = defaultRules;
const names = ['Adit', 'Rani'];

function start(overrides: Partial<Rules> = {}, rngState = [1, 2, 3, 4], players = names) {
  const transport = createLocalTransport({
    names: players,
    rules: { ...rules, ...overrides },
    rngState,
  });
  const messages: TransportMessage[] = [];
  transport.subscribe((message) => messages.push(message));
  const last = () => {
    const message = messages.findLast((m) => m.type === 'state');
    if (!message || message.type !== 'state') throw new Error('No state yet');
    return message;
  };
  // Sends a move, then lets any hand-over pause run out, as a player waiting for the screen would.
  const act = (move: Parameters<typeof transport.send>[0]) => {
    transport.send(move);
    vi.advanceTimersByTime(handOverDelay);
  };
  return { transport, messages, last, act };
}

// A simple player: reveal, play the first legal card, or draw, keep, accept.
function nextMove(message: StateMessage) {
  const { view } = message;
  if (message.covered) return { type: 'reveal' } as const;
  if (view.phase === 'roundOver') return { type: 'next' } as const;
  const [cardId] = playableCardIds(view);
  if (cardId) return { type: 'play', cardId, color: 'koral', rev: view.rev } as const;
  if (view.phase === 'drawn') return { type: 'keep', rev: view.rev } as const;
  if (view.phase === 'respond') return { type: 'accept', rev: view.rev } as const;
  return { type: 'draw', rev: view.rev } as const;
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('single-device transport', () => {
  test('sends the first round right away, for the player who moves first', () => {
    const { last } = start();
    const message = last();
    expect(message.view.phase).toBe('turn');
    expect(message.view.seat).toBe(message.view.turn);
    expect(message.view.hand).toHaveLength(7);
    expect(message.names).toEqual(names);
    expect(message.covered).toBeFalsy();
  });

  test('when the turn passes, the mover first sees the move land, then the cards are covered', () => {
    const { transport, messages, last } = start();
    const first = last().view.seat;
    while (last().view.turn === first) transport.send(nextMove(last()));
    expect(last().view.seat).toBe(first);
    expect(last().covered).toBeFalsy();
    transport.send({ type: 'call' });
    expect(messages.at(-1)).toEqual({ type: 'error', code: 'illegal_action' });
    vi.advanceTimersByTime(handOverDelay);
    expect(last().view.seat).not.toBe(first);
    expect(last().covered).toBe(true);
  });

  test('the table stays open longer when several cards are drawn', () => {
    const { transport, last } = start({ match: 'points', stack: true });
    const drawn = () => {
      const event = last().events.find(({ type }) => type === 'drew');
      return event?.type === 'drew' ? event.count : 0;
    };
    for (let i = 0; i < 500 && drawn() < 2; i++) {
      if (last().view.turn !== last().view.seat) vi.advanceTimersByTime(callTime);
      transport.send(nextMove(last()));
    }
    expect(drawn()).toBeGreaterThanOrEqual(2);
    vi.advanceTimersByTime(handOverDelay + (drawn() - 1) * extraCardDelay - 1);
    expect(last().covered).toBeFalsy();
    vi.advanceTimersByTime(1);
    expect(last().covered).toBe(true);
  });

  test('when the turn passes, the cards stay covered until the next player reveals them', () => {
    const { transport, act, last } = start();
    const first = last().view.seat;
    while (last().view.seat === first) act(nextMove(last()));
    expect(last().covered).toBe(true);
    transport.send({ type: 'reveal' });
    expect(last().covered).toBeFalsy();
    expect(last().view.seat).not.toBe(first);
  });

  test('a move the engine rejects comes back as an error', () => {
    const { transport, messages, last } = start();
    transport.send({ type: 'keep', rev: last().view.rev });
    expect(messages.at(-1)).toEqual({ type: 'error', code: 'illegal_action' });
  });

  test('the turn timer starts only after the reveal, then runs the timeout', () => {
    const { transport, act, last } = start({ timer: 20 });
    expect(last().deadline).toBe(Date.now() + 20_000);
    const first = last().view.seat;
    while (last().view.seat === first) act(nextMove(last()));
    expect(last().deadline).toBeUndefined();
    vi.advanceTimersByTime(60_000);
    const rev = last().view.rev;
    transport.send({ type: 'reveal' });
    expect(last().deadline).toBe(Date.now() + 20_000);
    vi.advanceTimersByTime(20_000);
    expect(last().view.rev).toBe(rev + 1);
    expect(last().view.timeouts[last().view.turn === 0 ? 1 : 0]).toBe(1);
  });

  // Nobody calls Siji, so sooner or later a player's turn ends with one card left.
  function untilOneCardLeft({ act, last }: ReturnType<typeof start>) {
    for (let i = 0; i < 500; i++) {
      const { view } = last();
      if (view.catchable === view.seat && view.turn !== view.seat) return;
      act(nextMove(last()));
    }
    throw new Error('Nobody got down to one card');
  }

  test('a player down to one card has time to call Siji before the cards are covered', () => {
    const game = start();
    untilOneCardLeft(game);
    const { transport, last } = game;
    const { seat } = last().view;
    transport.send({ type: 'call' });
    expect(last().events).toEqual([{ type: 'called', seat }]);
    expect(last().view.seat).toBe(seat);
    expect(last().view.catchable).toBeNull();
    vi.advanceTimersByTime(handOverDelay);
    expect(last().covered).toBe(true);
  });

  test('a player who lets that time pass can be caught by the next one', () => {
    const game = start();
    untilOneCardLeft(game);
    const { transport, last } = game;
    expect(last().covered).toBeFalsy();
    vi.advanceTimersByTime(callTime);
    expect(last().covered).toBe(true);
    const { view } = last();
    transport.send({ type: 'reveal' });
    transport.send({ type: 'catch' });
    expect(last().view.catchable).toBeNull();
    expect(last().events).toContainEqual({ type: 'caught', seat: view.catchable });
  });

  test('every change is saved, and a saved match resumes where it was, cover included', () => {
    const saved: LocalMatch[] = [];
    const first = createLocalTransport({
      names,
      rules,
      rngState: [1, 2, 3, 4],
      onSave: (match) => saved.push(match),
    });
    const before: TransportMessage[] = [];
    first.subscribe((message) => before.push(message));
    for (let i = 0; i < 12; i++) {
      const message = before.findLast((m) => m.type === 'state');
      if (message?.type !== 'state') throw new Error('No state yet');
      first.send(nextMove(message));
      vi.advanceTimersByTime(handOverDelay);
    }
    const lastBefore = before.findLast((m) => m.type === 'state');
    first.close();

    const match = saved.at(-1);
    if (!match) throw new Error('Nothing saved');
    const resumed = createLocalTransport({
      names: ['X', 'Y'],
      rules,
      saved: JSON.parse(JSON.stringify(match)),
    });
    const after: TransportMessage[] = [];
    resumed.subscribe((message) => after.push(message));
    expect(after[0]).toEqual({ ...lastBefore, events: [] });
  });

  test('a resumed match goes on with the turn time that was left', () => {
    const saved: LocalMatch[] = [];
    const first = createLocalTransport({
      names,
      rules: { ...rules, timer: 20 },
      rngState: [1, 2, 3, 4],
      onSave: (match) => saved.push(match),
    });
    first.subscribe(() => {});
    vi.advanceTimersByTime(8_000);
    first.close();
    const match = saved.at(-1);
    if (!match?.deadline) throw new Error('No deadline saved');
    const deadline = match.deadline;

    vi.advanceTimersByTime(2_000);
    const resumed = createLocalTransport({
      names,
      rules,
      saved: JSON.parse(JSON.stringify(match)),
    });
    const after: TransportMessage[] = [];
    resumed.subscribe((message) => after.push(message));
    const opened = after.findLast((m) => m.type === 'state');
    expect(opened?.type === 'state' && opened.deadline).toBe(deadline);
    const turn = opened?.type === 'state' ? opened.view.turn : null;
    vi.advanceTimersByTime(10_000 - 1);
    expect(after.findLast((m) => m.type === 'state')).toBe(opened);
    vi.advanceTimersByTime(1 + handOverDelay);
    const moved = after.findLast((m) => m.type === 'state');
    expect(moved?.type === 'state' && moved.view.timeouts[turn ?? 0]).toBe(1);
  });

  test('the match time stands still while the phone is handed over', () => {
    const { transport, act, last } = start({ duration: 5 });
    const { seat } = last().view;
    expect(last().matchEnds).toBe(Date.now() + 5 * 60_000);
    vi.advanceTimersByTime(60_000);
    while (last().view.seat === seat) act(nextMove(last()));
    expect(last().covered).toBe(true);
    vi.advanceTimersByTime(20 * 60_000);
    expect(last().view.timeUp).toBe(false);
    transport.send({ type: 'reveal' });
    expect(last().matchEnds).toBe(Date.now() + 4 * 60_000);
    vi.advanceTimersByTime(4 * 60_000);
    expect(last().events).toEqual([{ type: 'timeUp' }]);
    // The turn in progress goes on; the match ends with one of the next ones.
    expect(last().view.phase).toBe('turn');
    for (let i = 0; i < 100 && last().view.phase !== 'matchOver'; i++) act(nextMove(last()));
    expect(last().view.phase).toBe('matchOver');
  });

  test('a resumed match goes on with the match time that was left', () => {
    const saved: LocalMatch[] = [];
    const setup = { names, rules: { ...rules, duration: 5 as const } };
    const first = createLocalTransport({ ...setup, onSave: (match) => saved.push(match) });
    let rev = 0;
    first.subscribe((next) => (rev = next.type === 'state' ? next.rev : rev));
    vi.advanceTimersByTime(60_000);
    first.send({ type: 'draw', rev });
    first.close();
    const match = saved.at(-1);
    if (!match) throw new Error('Nothing saved');
    expect(match.matchLeft).toBe(4 * 60_000);
    vi.advanceTimersByTime(60 * 60_000);
    const resumed = createLocalTransport({ ...setup, saved: match });
    let message: TransportMessage | undefined;
    resumed.subscribe((next) => (message = next));
    expect(message).toMatchObject({ matchEnds: Date.now() + 4 * 60_000 });
  });

  test('three players pass the device round the table', () => {
    const { act, last } = start({}, [1, 2, 3, 4], ['Adit', 'Rani', 'Budi']);
    expect(last().names).toEqual(['Adit', 'Rani', 'Budi']);
    expect(last().view.handCounts).toEqual([7, 7, 7]);
    const turns = new Set<number>();
    for (let i = 0; i < 60 && last().view.phase === 'turn'; i++) {
      turns.add(last().view.turn);
      act(nextMove(last()));
    }
    expect(turns).toEqual(new Set([0, 1, 2]));
  });

  test.each([3, 4])('a match of %i players can be played to the end', (players) => {
    const table = ['Adit', 'Rani', 'Budi', 'Sari'].slice(0, players);
    const { act, last } = start({ match: 'points', stack: true }, [5, 6, 7, 8], table);
    for (let i = 0; i < 40_000 && last().view.phase !== 'matchOver'; i++) {
      act(nextMove(last()));
    }
    expect(last().view.phase).toBe('matchOver');
  });

  test.each(['one', 'bestOf3', 'points'] as const)(
    'a %s match can be played to the end',
    (match) => {
      const { act, last } = start({ match, stack: true, challenge: true });
      for (let i = 0; i < 20_000 && last().view.phase !== 'matchOver'; i++) {
        act(nextMove(last()));
      }
      expect(last().view.phase).toBe('matchOver');
      expect(last().view.seat).toBe(last().view.winner);
    },
  );

  describe('a WANI! dare', () => {
    // Four players around one phone, or those given; seat 1 was dared and holds the phone.
    function dared(overrides: Partial<Rules> = {}, table = ['Adit', 'Rani', 'Budi', 'Sari']) {
      const saved: LocalMatch[] = [];
      const setup = { names: table, rules: { ...rules, dare: 'together' as const, ...overrides } };
      createLocalTransport({ ...setup, onSave: (match) => saved.push(match) }).close();
      const match = saved.at(-1);
      if (!match) throw new Error('Nothing saved');
      const dare = { challenge: 7, from: 0 as const, votes: table.map(() => null) };
      const state = { ...match.state, phase: 'dared' as const, turn: 1 as const, dare };
      const transport = createLocalTransport({
        ...setup,
        saved: { names: table, state, shownSeat: 1 },
      });
      const messages: TransportMessage[] = [];
      transport.subscribe((message) => messages.push(message));
      const last = () => messages.findLast((m) => m.type === 'state') as StateMessage;
      transport.send({ type: 'answerDare', brave: true, rev: last().view.rev });
      return { transport, last, messages };
    }

    test('one answer counts for the whole jury, and a success leads to the reward', () => {
      const { transport, last } = dared();
      expect(last().view.phase).toBe('judging');
      expect(last().deadline).toBe(Date.now() + 60_000);
      transport.send({ type: 'vote', success: true, challenge: 7 });
      expect(last().view).toMatchObject({ phase: 'reward', seat: 1 });
      expect(last().deadline).toBeUndefined();
      const [cardId = ''] = playableCardIds(last().view);
      transport.send({ type: 'dropCard', cardId, rev: last().view.rev });
      expect(last().view.hand).toHaveLength(6);
      vi.advanceTimersByTime(handOverDelay);
      expect(last()).toMatchObject({ covered: true, view: { phase: 'turn', seat: 2 } });
    });

    test('a failure draws four, seen by the dared player before the phone moves on', () => {
      const { transport, last } = dared();
      transport.send({ type: 'vote', success: false, challenge: 7 });
      expect(last().events).toContainEqual(
        expect.objectContaining({ type: 'judged', seat: 1, success: false, no: 2 }),
      );
      expect(last().view.seat).toBe(1);
      expect(last().view.hand).toHaveLength(11);
      vi.advanceTimersByTime(verdictTime);
      expect(last()).toMatchObject({ covered: true, view: { seat: 2 } });
    });

    test('with two players the one who dares judges, and the phone goes back to them', () => {
      const { transport, last } = dared({}, ['Adit', 'Rani']);
      transport.send({ type: 'vote', success: false, challenge: 7 });
      expect(last().events).toContainEqual(
        expect.objectContaining({ type: 'judged', seat: 1, success: false, no: 1 }),
      );
      vi.advanceTimersByTime(verdictTime);
      expect(last()).toMatchObject({ covered: true, view: { phase: 'turn', seat: 0 } });
    });

    test('a vote without a dare is refused', () => {
      const { transport, messages } = start({}, [1, 2, 3, 4], ['Adit', 'Rani', 'Budi']);
      transport.send({ type: 'vote', success: true, challenge: 7 });
      expect(messages.at(-1)).toEqual({ type: 'error', code: 'illegal_action' });
    });
  });
});

test('a match of Siji Ngitung is played to its end on one device', () => {
  const { transport, last } = start({ game: 'ngitung' });
  const move = ({ view, covered }: StateMessage) => {
    const { rev } = view;
    if (covered) return { type: 'reveal' } as const;
    if (view.phase === 'place')
      return { type: 'place', cardId: view.hand[0]?.id ?? '', rev } as const;
    const [match] = matchesFor(view.shelf, view.hand);
    if (match) return { type: 'match', ...match, rev } as const;
    const done = view.drew || view.shelf.some(({ matched }) => matched.length > 0);
    return { type: done ? 'endTurn' : 'draw', rev } as const;
  };
  for (let step = 0; step < 2_000 && last().view.phase !== 'matchOver'; step++) {
    transport.send(move(last()));
    // Long enough for a player with one card, who may still say Siji.
    vi.advanceTimersByTime(callTime);
  }
  expect(last().view.phase).toBe('matchOver');
  expect(last().view.hand).toEqual([]);
});

test('a match of Siji Nolak is played to its end without handing the phone over', () => {
  const { transport, last } = start({ game: 'nolak' });
  for (let step = 0; step < 200 && last().view.phase !== 'matchOver'; step++) {
    const { view, covered } = last();
    expect(covered).toBeUndefined();
    expect(view.seat).toBe(view.turn);
    const cardId = view.plates[0]?.card.id ?? '';
    const refuses = step % 2 === 0 && (view.tea[view.seat] ?? 0) > 0;
    transport.send({ type: refuses ? 'refuse' : 'take', cardId, rev: view.rev });
  }
  expect(last().view.phase).toBe('matchOver');
});

test('the next player of Siji Nolak has their turn time at once', () => {
  const { transport, last } = start({ game: 'nolak', timer: 20 });
  const { view } = last();
  transport.send({ type: 'refuse', cardId: view.plates[0]?.card.id ?? '', rev: view.rev });
  expect(last().deadline).toBe(Date.now() + 20_000);
  vi.advanceTimersByTime(20_000);
  expect(last().view.turn).toBe(view.turn);
});

test('a match of Siji-do is played to its end without handing the phone over', () => {
  const { transport, last } = start({ game: 'sijido', timer: 20 });
  for (let step = 0; step < 3_000 && last().view.phase !== 'matchOver'; step++) {
    const { view, covered, deadline } = last();
    expect(covered).toBeUndefined();
    expect(view.seat).toBe(view.turn);
    expect(deadline).toBe(Date.now() + 20_000);
    const [move] = view.race ? raceMoves(view.race, view.seat) : [];
    const { rev } = view;
    if (move) transport.send({ type: 'move', pawn: move.pawn, rev });
    else transport.send({ type: 'roll', rev });
  }
  expect(last().view.phase).toBe('matchOver');
});

test('a match of Siji Juragan is played to its end without handing the phone over', () => {
  const { transport, last } = start({ game: 'juragan', timer: 30 });
  for (let step = 0; step < 3_000 && last().view.phase !== 'matchOver'; step++) {
    const { view, covered } = last();
    expect(covered).toBeUndefined();
    expect(view.seat).toBe(view.turn);
    const moves = view.market ? marketMoves(view.market, view.phase, view.seat) : [];
    const move = moves[(step * 7) % moves.length];
    if (!move) throw new Error(`No move in ${view.phase}`);
    transport.send({ ...move, rev: view.rev } as Parameters<typeof transport.send>[0]);
  }
  expect(last().view.phase).toBe('matchOver');
});

test('a turn of Siji Juragan keeps its time until the next roll', () => {
  const { transport, last } = start({ game: 'juragan', timer: 30 });
  // Waits 10 seconds before every move. Only a roll, an offer or a new turn starts the clock.
  for (let step = 0; step < 60; step++) {
    const { view, deadline } = last();
    const moves = view.market ? marketMoves(view.market, view.phase, view.seat) : [];
    const move = moves.find(({ type }) => type !== 'offerSwap');
    if (!move || deadline === undefined) throw new Error(`No move in ${view.phase}`);
    vi.advanceTimersByTime(10_000);
    if (last().view.rev !== view.rev) continue; // out of time
    transport.send({ ...move, rev: view.rev } as Parameters<typeof transport.send>[0]);
    const sameTurn = last().view.turn === view.turn && move.type !== 'roll';
    expect(last().deadline).toBe(sameTurn ? deadline : Date.now() + 30_000);
  }
});
