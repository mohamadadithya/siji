import {
  defaultRules,
  matchesFor,
  canMakeOne,
  marketMoves,
  raceMoves,
  type GameState,
  type Market,
  type Rules,
  type Seat,
} from '@siji/engine';
import {
  botTimes,
  catchDelay,
  chatLimit,
  offerTime,
  pauseAllowance,
  pauseLimit,
} from '@siji/protocol';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  chatFor,
  cleanupDelay,
  createRoom,
  expired,
  handle,
  join,
  nextAlarm,
  presence,
  restore,
  say,
  spectatorStateFor,
  stateFor,
  stir,
  wake,
  type RoomRecord,
} from './room';

const rules: Rules = defaultRules;
const seed = [1, 2, 3, 4];
const start = 1_000_000;

// Both players in and connected: the first round has started.
function fullRoom(overrides: Partial<Rules> = {}): RoomRecord {
  const room = createRoom({ ...rules, ...overrides }, seed, start);
  join(room, { name: 'Adit' }, start);
  join(room, { name: 'Rani' }, start);
  presence(room, [0, 1], start);
  return room;
}

const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

describe('joining', () => {
  test('the first player gets seat 0 and a token, and the room waits in the lobby', () => {
    const room = createRoom(rules, seed, start);
    const result = join(room, { name: 'Adit' }, start);
    expect(result).toMatchObject({ ok: true, seat: 0 });
    expect(result.ok && result.token).toMatch(/^[0-9a-f]{32}$/);
    expect(room.game.phase).toBe('lobby');
    expect(stateFor(room, 0, []).names).toEqual(['Adit', '']);
  });

  test('the second player starts the first round', () => {
    const room = fullRoom();
    expect(room.game.phase).toBe('turn');
    expect(room.names).toEqual(['Adit', 'Rani']);
  });

  test('a third player without a token finds the room full', () => {
    const room = fullRoom();
    expect(join(room, { name: 'Budi' }, start)).toEqual({ ok: false, code: 'room_full' });
  });

  test('a token brings the player back to the same seat', () => {
    const room = createRoom(rules, seed, start);
    join(room, { name: 'Adit' }, start);
    const second = join(room, { name: 'Rani' }, start);
    if (!second.ok) throw new Error('second join failed');
    expect(join(room, { token: second.token, name: 'Lain' }, start)).toMatchObject({
      ok: true,
      seat: 1,
    });
    expect(room.names[1]).toBe('Rani');
  });

  test('leaving the lobby frees the seat', () => {
    const room = createRoom(rules, seed, start);
    join(room, { name: 'Adit' }, start);
    expect(handle(room, 0, { type: 'leave' }, start, [0])).toEqual({ ok: true, events: [] });
    expect(room.tokens[0]).toBeNull();
    expect(join(room, { name: 'Rani' }, start)).toMatchObject({ ok: true, seat: 0 });
  });
});

describe('moves', () => {
  test('a move with an old rev is refused', () => {
    const room = fullRoom();
    const seat = room.game.turn;
    const rev = room.game.rev;
    expect(handle(room, seat, { type: 'draw', rev }, start, [0, 1]).ok).toBe(true);
    expect(handle(room, seat, { type: 'draw', rev }, start, [0, 1])).toEqual({
      ok: false,
      code: 'stale_rev',
    });
  });

  test('the single-device reveal message is refused', () => {
    const room = fullRoom();
    expect(handle(room, 0, { type: 'reveal' }, start, [0, 1])).toEqual({
      ok: false,
      code: 'illegal_action',
    });
  });

  test('catching is refused during the first second after the opponent can be caught', () => {
    const room = fullRoom();
    room.game = { ...room.game, catchable: 1 };
    room.catchableSince = start;
    expect(handle(room, 0, { type: 'catch' }, start + catchDelay - 1, [0, 1])).toEqual({
      ok: false,
      code: 'illegal_action',
    });
  });

  test('leaving during a match forfeits it to the opponent', () => {
    const room = fullRoom();
    expect(handle(room, 0, { type: 'leave' }, start, [0, 1]).ok).toBe(true);
    expect(room.game.phase).toBe('matchOver');
    expect(room.game.winner).toBe(1);
  });
});

describe('fresh randomness', () => {
  // The first roll of a race in a room with this seed, after stirring in `fresh`.
  const firstRoll = (fresh: number[]) => {
    const room = fullRoom({ game: 'sijido' });
    stir(room, fresh);
    const roll = { type: 'roll', rev: room.game.rev } as const;
    const change = handle(room, room.game.turn, roll, start, [0, 1]);
    return change.ok && change.events.find((event) => event.type === 'rolled')?.die;
  };

  // Distinct numbers over the whole range of a word, as random ones are.
  const spread = (word: number) => Math.imul(word, 0x9e3779b1) >>> 0;

  test('knowing the whole state of a room does not tell the next roll', () => {
    const rolls = Array.from({ length: 60 }, (_, word) => firstRoll([spread(word), 0, 0, 0]));
    expect(new Set(rolls)).toEqual(new Set([1, 2, 3, 4, 5, 6]));
  });

  test('it is mixed in, so what was there still counts', () => {
    const room = fullRoom();
    const before = room.game.rngState;
    stir(room, [0, 0, 0, 0]);
    expect(room.game.rngState).toEqual(before);
    stir(room, [0xffffffff, 1, 0, 0]);
    expect(room.game.rngState).not.toEqual(before);
    expect(room.game.rngState.every((word) => word >= 0 && word <= 0xffffffff)).toBe(true);
  });
});

describe('turn timer', () => {
  test('the server plays a timeout once the deadline passes', () => {
    const room = fullRoom({ timer: 20 });
    expect(room.deadline).toBe(start + 20_000);
    expect(nextAlarm(room)).toBe(start + 20_000);
    const rev = room.game.rev;
    expect(wake(room, start + 19_999)).toBeNull();
    expect(room.game.rev).toBe(rev);
    expect(wake(room, start + 20_000)?.length).toBeGreaterThan(0);
    expect(room.game.rev).toBeGreaterThan(rev);
  });

  test('saying Siji does not restart the timer', () => {
    const room = fullRoom({ timer: 20 });
    handle(room, room.game.turn, { type: 'call' }, start + 5_000, [0, 1]);
    expect(room.deadline).toBe(start + 20_000);
  });
});

describe('match time', () => {
  const minutes = 60_000;

  test('it runs from the deal, and the match ends with the turn in progress', () => {
    const room = fullRoom({ duration: 5, timer: 20 });
    expect(stateFor(room, 0, []).matchEnds).toBe(start + 5 * minutes);
    room.deadline = start + 5 * minutes + 8_000;
    expect(nextAlarm(room)).toBe(start + 5 * minutes);
    expect(wake(room, start + 5 * minutes - 1)).toBeNull();
    expect(wake(room, start + 5 * minutes)).toEqual([{ type: 'timeUp' }]);
    expect(room.game.phase).toBe('turn');
    // The turn keeps the time it had, and nothing wakes the room for the match time again.
    expect(nextAlarm(room)).toBe(start + 5 * minutes + 8_000);
    expect(stateFor(room, 0, [])).not.toHaveProperty('matchEnds');
  });

  test('a pause stops it', () => {
    const room = fullRoom({ duration: 10 });
    presence(room, [0], start + 4 * minutes);
    expect(nextAlarm(room)).toBeNull();
    expect(wake(room, start + 30 * minutes)).toBeNull();
    presence(room, [0, 1], start + 60 * minutes);
    expect(nextAlarm(room)).toBe(start + 66 * minutes);
  });

  test('a match that ends early takes its time with it, and the next one gets its own', () => {
    const room = fullRoom({ duration: 5 });
    handle(room, 0, { type: 'leave' }, start, [0, 1]);
    expect(room.game.phase).toBe('matchOver');
    expect(nextAlarm(room)).toBeNull();
    handle(room, 1, { type: 'next' }, start + 9 * minutes, [0, 1]);
    expect(room.matchEnds).toBe(start + 14 * minutes);
  });

  test('without the rule, or in a longer match, there is none', () => {
    expect(nextAlarm(fullRoom())).toBeNull();
    expect(nextAlarm(fullRoom({ duration: 5, match: 'bestOf3' }))).toBeNull();
  });
});

describe('disconnecting', () => {
  test('a player dropping during respond pauses the game and keeps the time left', () => {
    const room = fullRoom({ timer: 20, stack: true });
    room.game = {
      ...room.game,
      phase: 'respond',
      pending: { kind: 'draw2', total: 2, from: 0, canChallenge: false, bluff: false },
    };
    const seat = room.game.turn;
    presence(room, [other(seat)], start + 8_000);
    expect(room.game.phase).toBe('paused');
    expect(stateFor(room, other(seat), []).deadline).toBe(start + 8_000 + pauseLimit);
    expect(wake(room, start + 60_000)).toBeNull();

    presence(room, [0, 1], start + 90_000);
    expect(room.game.phase).toBe('respond');
    expect(room.deadline).toBe(start + 90_000 + 12_000);
  });

  test('the player still here can end the match only after the pause runs out', () => {
    const room = fullRoom();
    presence(room, [0], start);
    expect(handle(room, 0, { type: 'end' }, start + pauseLimit - 1, [0])).toEqual({
      ok: false,
      code: 'illegal_action',
    });
    expect(handle(room, 0, { type: 'end' }, start + pauseLimit, [0]).ok).toBe(true);
    expect(room.game.phase).toBe('matchOver');
    expect(room.game.winner).toBe(0);
  });

  describe('the pause allowance', () => {
    // Seat 1 is away for `time` and comes back; returns when.
    function away(room: RoomRecord, from: number, time: number) {
      presence(room, [0], from);
      presence(room, [0, 1], from + time);
      return from + time;
    }
    const mayGoOn = (room: RoomRecord, now: number) =>
      handle(room, 0, { type: 'end' }, now, [0]).ok;

    test('dropping out again and again uses it up, and then the others need not wait', () => {
      const room = fullRoom();
      let now = start;
      for (let time = 0; time < pauseAllowance; time += 100_000) now = away(room, now, 100_000);
      presence(room, [0], now);
      expect(stateFor(room, 0, []).deadline).toBe(now);
      expect(mayGoOn(room, now)).toBe(true);
    });

    test('a pause lasts no longer than what is left of it', () => {
      const room = fullRoom();
      let now = start;
      for (const time of [100_000, 100_000, 70_000]) now = away(room, now, time);
      presence(room, [0], now);
      expect(stateFor(room, 0, []).deadline).toBe(now + 30_000);
      expect(mayGoOn(room, now + 29_999)).toBe(false);
      expect(mayGoOn(room, now + 30_000)).toBe(true);
    });

    test('it is counted per player, and only until the others could have gone on', () => {
      const room = fullRoom();
      // The others chose to wait for an hour; that costs one full pause.
      const now = away(room, start, 60 * 60_000);
      expect(room.pauseUsed).toEqual([0, pauseLimit]);
      presence(room, [1], now);
      expect(stateFor(room, 1, []).deadline).toBe(now + pauseLimit);
    });

    test('a new match starts with a full one', () => {
      const room = fullRoom();
      const now = away(room, start, 100_000);
      handle(room, 0, { type: 'leave' }, now, [0, 1]);
      handle(room, 1, { type: 'next' }, now, [0, 1]);
      away(room, now, 1_000);
      expect(room.pauseUsed).toEqual([0, 1_000]);
    });
  });

  test('an empty room expires after 30 minutes', () => {
    const room = fullRoom();
    presence(room, [], start);
    expect(nextAlarm(room)).toBe(start + cleanupDelay);
    expect(expired(room, start + cleanupDelay - 1)).toBe(false);
    expect(expired(room, start + cleanupDelay)).toBe(true);
    presence(room, [0], start + 10);
    expect(expired(room, start + cleanupDelay)).toBe(false);
  });

  test('a room nobody joined expires too', () => {
    const room = createRoom(rules, seed, start);
    expect(nextAlarm(room)).toBe(start + cleanupDelay);
  });
});

describe('rooms of three and four seats', () => {
  function bigRoom(seats: number, names: string[]): RoomRecord {
    const room = createRoom(rules, seed, start, seats);
    for (const name of names) join(room, { name }, start);
    return room;
  }

  test('the room waits in the lobby even when full, until the first player starts it', () => {
    const room = bigRoom(3, ['Adit', 'Rani', 'Budi']);
    expect(room.game.phase).toBe('lobby');
    expect(handle(room, 1, { type: 'start' }, start, [0, 1, 2])).toEqual({
      ok: false,
      code: 'illegal_action',
    });
    expect(handle(room, 0, { type: 'start' }, start, [0, 1, 2]).ok).toBe(true);
    expect(room.game.phase).toBe('turn');
    expect(room.game.hands.map((hand) => hand.length)).toEqual([7, 7, 7]);
  });

  test('started with two of four seats taken: the empty seats are left out', () => {
    const room = bigRoom(4, ['Adit', 'Rani']);
    handle(room, 0, { type: 'start' }, start, [0, 1]);
    expect(room.game.out).toEqual([false, false, true, true]);
    expect(stateFor(room, 0, []).names).toEqual(['Adit', 'Rani', '', '']);
  });

  test('one player cannot start alone', () => {
    const room = bigRoom(3, ['Adit']);
    expect(handle(room, 0, { type: 'start' }, start, [0]).ok).toBe(false);
  });

  test('nobody new sits down while a match is on', () => {
    const room = bigRoom(4, ['Adit', 'Rani', 'Budi']);
    handle(room, 0, { type: 'start' }, start, [0, 1, 2]);
    expect(join(room, { name: 'Sari' }, start)).toEqual({ ok: false, code: 'room_full' });
  });

  test('a player who leaves gives up the seat, and the others play on', () => {
    const room = bigRoom(3, ['Adit', 'Rani', 'Budi']);
    handle(room, 0, { type: 'start' }, start, [0, 1, 2]);
    const result = handle(room, 2, { type: 'leave' }, start, [0, 1, 2]);
    expect(result.ok && result.events).toContainEqual({ type: 'removed', seat: 2 });
    expect(room.game.phase).not.toBe('matchOver');
    expect(room.tokens[2]).toBeNull();
    expect(presence(room, [0, 1], start)).toEqual([]);
  });

  test('after the pause runs out, the match goes on without the player who is away', () => {
    const room = bigRoom(3, ['Adit', 'Rani', 'Budi']);
    handle(room, 0, { type: 'start' }, start, [0, 1, 2]);
    presence(room, [0, 1], start);
    expect(room.game.phase).toBe('paused');
    const later = start + pauseLimit;
    const result = handle(room, 0, { type: 'end' }, later, [0, 1]);
    expect(result.ok && result.events).toContainEqual({ type: 'removed', seat: 2 });
    expect(result.ok && result.events).toContainEqual({ type: 'resumed' });
    expect(room.game.phase).toBe('turn');
  });

  test('someone leaving during a pause does not stop the others from going on', () => {
    const room = bigRoom(4, ['Adit', 'Rani', 'Budi', 'Sari']);
    handle(room, 0, { type: 'start' }, start, [0, 1, 2, 3]);
    presence(room, [0, 1, 2], start);
    handle(room, 2, { type: 'leave' }, start + 1_000, [0, 1, 2]);
    presence(room, [0, 1], start + 1_000);
    expect(stateFor(room, 0, []).deadline).toBe(start + pauseLimit);
    expect(handle(room, 0, { type: 'end' }, start + pauseLimit, [0, 1]).ok).toBe(true);
    expect(room.game.phase).toBe('turn');
  });

  test('a new match after the last one takes everyone still seated', () => {
    const room = bigRoom(3, ['Adit', 'Rani', 'Budi']);
    handle(room, 0, { type: 'start' }, start, [0, 1, 2]);
    handle(room, 1, { type: 'leave' }, start, [0, 1, 2]);
    handle(room, 2, { type: 'leave' }, start, [0, 2]);
    expect(room.game.phase).toBe('matchOver');
    expect(join(room, { name: 'Sari' }, start)).toMatchObject({ ok: true, seat: 1 });
    expect(handle(room, 0, { type: 'next' }, start, [0, 1, 2]).ok).toBe(true);
    expect(room.game.out).toEqual([false, false, false]);
  });
});

describe('a room for adults', () => {
  const adults: Rules = { ...rules, adult: true };

  test('takes only players who confirmed their age, and those who come back', () => {
    const room = createRoom(adults, seed, start, 3);
    expect(join(room, { name: 'Adit' }, start)).toEqual({ ok: false, code: 'adult_room' });
    expect(room.names).toEqual([null, null, null]);
    const joined = join(room, { name: 'Adit', adult: true }, start);
    if (!joined.ok) throw new Error(joined.code);
    expect(join(room, { name: 'Adit', token: joined.token }, start)).toMatchObject({ seat: 0 });
  });

  test('stays one, and a regular room never becomes one', () => {
    for (const [now, next] of [
      [adults, rules],
      [rules, adults],
    ] as const) {
      const room = createRoom(now, seed, start, 3);
      join(room, { name: 'Adit', adult: true }, start);
      const refused = { ok: false, code: 'illegal_action' };
      expect(handle(room, 0, { type: 'rules', rules: next }, start, [0])).toEqual(refused);
      const changed = { ...now, stack: true };
      expect(handle(room, 0, { type: 'rules', rules: changed }, start, [0]).ok).toBe(true);
    }
  });
});

describe('changing the rules between matches', () => {
  const changed: Rules = { ...rules, match: 'bestOf3', stack: true, timer: 30 };

  test('the first seated player changes them in the lobby, and everyone sees who that is', () => {
    const room = createRoom(rules, seed, start, 3);
    join(room, { name: 'Adit' }, start);
    join(room, { name: 'Rani' }, start);
    expect(stateFor(room, 1, []).host).toBe(0);
    const result = handle(room, 0, { type: 'rules', rules: changed }, start, [0, 1]);
    expect(result).toEqual({ ok: true, events: [{ type: 'rulesChanged' }] });
    expect(stateFor(room, 1, []).view.rules).toEqual(changed);
  });

  test('nobody else can change them', () => {
    const room = createRoom(rules, seed, start, 3);
    join(room, { name: 'Adit' }, start);
    join(room, { name: 'Rani' }, start);
    expect(handle(room, 1, { type: 'rules', rules: changed }, start, [0, 1])).toEqual({
      ok: false,
      code: 'illegal_action',
    });
    expect(room.game.rules).toEqual(rules);
  });

  test('in a two-seat room they change after the match, for the next one', () => {
    const room = fullRoom();
    expect(handle(room, 0, { type: 'rules', rules: changed }, start, [0, 1]).ok).toBe(false);
    room.game = { ...room.game, phase: 'matchOver' };
    expect(handle(room, 0, { type: 'rules', rules: changed }, start, [0, 1]).ok).toBe(true);
    handle(room, 1, { type: 'next' }, start, [0, 1]);
    expect(room.game.rules).toEqual(changed);
    expect(room.deadline).toBe(start + 30_000);
  });

  test('when the first player leaves the lobby, the next seated player takes over', () => {
    const room = createRoom(rules, seed, start, 3);
    join(room, { name: 'Adit' }, start);
    join(room, { name: 'Rani' }, start);
    handle(room, 0, { type: 'leave' }, start, [0, 1]);
    expect(stateFor(room, 1, []).host).toBe(1);
  });
});

describe('a room with teams', () => {
  test('starts with four players in, not with three', () => {
    const room = createRoom({ ...rules, teams: true }, seed, start, 6);
    for (const name of ['Adit', 'Rani', 'Budi']) join(room, { name }, start);
    const illegal = { ok: false, code: 'illegal_action' };
    expect(handle(room, 0, { type: 'start' }, start, [0, 1, 2])).toEqual(illegal);
    join(room, { name: 'Sari' }, start);
    expect(handle(room, 0, { type: 'start' }, start, [0, 1, 2, 3]).ok).toBe(true);
    expect(room.game.teams?.slice(0, 4)).toEqual([0, 1, 0, 1]);
  });
});

describe('chat', () => {
  const names = ['Adit', 'Rani', 'Budi', 'Sari'];
  function fourPlayers(teams: boolean) {
    const room = createRoom({ ...rules, teams }, seed, start, 4);
    for (const name of names) join(room, { name }, start);
    return room;
  }
  const texts = (room: RoomRecord, seat: Seat) => chatFor(room, seat).map(({ text }) => text);

  test('without teams, every player gets the message, with who said it', () => {
    const room = fourPlayers(false);
    handle(room, 0, { type: 'start' }, start, [0, 1, 2, 3]);
    expect(say(room, 1, 'Ayo!', start)).toEqual({ ok: true, id: 1 });
    for (const seat of [0, 1, 2, 3] as const) {
      expect(chatFor(room, seat)).toEqual([
        { id: 1, seat: 1, name: 'Rani', text: 'Ayo!', team: false },
      ]);
    }
  });

  test('in a match with teams, only the own team gets the message, also after the match', () => {
    const room = fourPlayers(true);
    say(room, 0, 'Halo semua', start);
    handle(room, 0, { type: 'start' }, start, [0, 1, 2, 3]);
    say(room, 0, 'Aku punya +4', start);
    room.game = { ...room.game, phase: 'matchOver', winner: 0 };
    say(room, 1, 'Yah, kalah', start);
    expect(texts(room, 0)).toEqual(['Halo semua', 'Aku punya +4']);
    expect(texts(room, 2)).toEqual(['Halo semua', 'Aku punya +4']);
    expect(texts(room, 1)).toEqual(['Halo semua', 'Yah, kalah']);
    expect(texts(room, 3)).toEqual(['Halo semua', 'Yah, kalah']);
    expect(chatFor(room, 2).at(-1)?.team).toBe(true);
  });

  test('someone new in the seat of a player who left does not get the old team messages', () => {
    const room = fourPlayers(true);
    handle(room, 0, { type: 'start' }, start, [0, 1, 2, 3]);
    say(room, 0, 'Rahasia tim', start);
    room.game = { ...room.game, phase: 'matchOver', winner: 0 };
    handle(room, 2, { type: 'leave' }, start, [0, 1, 2, 3]);
    join(room, { name: 'Eko' }, start);
    expect(room.names[2]).toBe('Eko');
    expect(texts(room, 2)).toEqual([]);
  });

  test('five messages in ten seconds is the limit for one player', () => {
    const room = fourPlayers(false);
    for (let count = 0; count < 5; count++) expect(say(room, 0, 'Hai', start).ok).toBe(true);
    expect(say(room, 0, 'Hai', start + 9_999)).toEqual({ ok: false, code: 'chat_too_fast' });
    expect(say(room, 1, 'Hai', start).ok).toBe(true);
    expect(say(room, 0, 'Hai', start + 10_000).ok).toBe(true);
  });

  test('the room keeps the latest messages, and gives only those after an id', () => {
    const room = fourPlayers(false);
    for (let count = 1; count <= chatLimit + 5; count++) {
      say(room, 0, `Pesan ${count}`, start + count * 10_000);
    }
    expect(texts(room, 1)).toHaveLength(chatLimit);
    expect(texts(room, 1)[0]).toBe('Pesan 6');
    expect(chatFor(room, 1, chatLimit + 4).map(({ id }) => id)).toEqual([chatLimit + 5]);
  });
});

test('after the match only the punished player may take a card, and everyone sees it', () => {
  const room = fullRoom({ punishment: true });
  handle(room, 0, { type: 'leave' }, start, [0, 1]);
  expect(room.game.phase).toBe('matchOver');
  const pick = { type: 'punish', index: 0, kind: 'brave' } as const;
  expect(handle(room, 1, pick, start, [0, 1])).toEqual({ ok: false, code: 'illegal_action' });
  expect(handle(room, 0, pick, start, [0, 1]).ok).toBe(true);
  expect(stateFor(room, 1, []).view.punishments?.[0]).toMatchObject({ seats: [0], kind: 'brave' });
});

describe('someone who only judges', () => {
  const withDares: Partial<Rules> = { dare: 'together' };
  const phaseOf = (room: RoomRecord) => room.game.phase;
  // Adit and Rani play, and Budi judges.
  function judged() {
    const room = fullRoom(withDares);
    join(room, { name: 'Budi' }, start);
    presence(room, [0, 1, 2], start);
    return room;
  }
  // Seat 0 is on turn with a WANI! card, and plays it.
  function dare(room: RoomRecord) {
    const wani = { id: 'dare-a', color: null, face: { kind: 'dare' as const } };
    const [first = [], ...others] = room.game.hands;
    room.game = { ...room.game, phase: 'turn', turn: 0, hands: [[wani, ...first], ...others] };
    const { rev } = room.game;
    return handle(
      room,
      0,
      { type: 'play', cardId: 'dare-a', color: 'plum', rev },
      start,
      [0, 1, 2],
    );
  }

  test('a room for two with WANI! cards waits for them, and then starts', () => {
    const room = fullRoom(withDares);
    expect(phaseOf(room)).toBe('lobby');
    expect(stateFor(room, 0, []).names).toEqual(['Adit', 'Rani', '']);
    expect(handle(room, 0, { type: 'start' }, start, [0, 1]).ok).toBe(false);
    expect(join(room, { name: 'Budi' }, start)).toMatchObject({ ok: true, seat: 2 });
    expect(phaseOf(room)).toBe('turn');
    const { view } = stateFor(room, 2, []);
    expect(view).toMatchObject({ seat: 2, hand: [], handCounts: [7, 7] });
    expect(view.judge).toEqual({ seat: 2, away: false });
    expect(join(room, { name: 'Sari' }, start)).toEqual({ ok: false, code: 'room_full' });
  });

  test('a bigger room needs three players, who all play', () => {
    const room = createRoom({ ...rules, ...withDares }, seed, start, 4);
    join(room, { name: 'Adit' }, start);
    join(room, { name: 'Rani' }, start);
    expect(handle(room, 0, { type: 'start' }, start, [0, 1]).ok).toBe(false);
    join(room, { name: 'Budi' }, start);
    expect(handle(room, 0, { type: 'start' }, start, [0, 1, 2]).ok).toBe(true);
    expect(room.game.out).toEqual([false, false, false, true]);
    expect(room.game.judge).toBeNull();
  });

  test('their vote decides, and they cannot play', () => {
    const room = judged();
    dare(room);
    const answer = { type: 'answerDare', brave: true, rev: room.game.rev } as const;
    handle(room, 1, answer, start, [0, 1, 2]);
    expect(phaseOf(room)).toBe('judging');
    const challenge = room.game.dare?.challenge ?? -1;
    const vote = { type: 'vote', success: false, challenge } as const;
    expect(handle(room, 0, vote, start, [0, 1, 2]).ok).toBe(false);
    expect(handle(room, 2, vote, start, [0, 1, 2]).ok).toBe(true);
    expect(room.game).toMatchObject({ phase: 'turn', turn: 0 });
    const draw = { type: 'draw', rev: room.game.rev } as const;
    expect(handle(room, 2, draw, start, [0, 1, 2]).ok).toBe(false);
  });

  test('while they are away play goes on without dares', () => {
    const room = judged();
    presence(room, [0, 1], start);
    expect(phaseOf(room)).toBe('turn');
    dare(room);
    expect(room.game).toMatchObject({ phase: 'turn', turn: 1, dare: null });
    presence(room, [0, 1, 2], start);
    dare(room);
    expect(phaseOf(room)).toBe('dared');
  });

  test('leaving ends the dare, and someone else may come to judge during the match', () => {
    const room = judged();
    dare(room);
    expect(handle(room, 2, { type: 'leave' }, start, [0, 1, 2]).ok).toBe(true);
    expect(room.game).toMatchObject({ phase: 'turn', turn: 1, dare: null, judge: null });
    expect(join(room, { name: 'Sari' }, start)).toMatchObject({ ok: true, seat: 2 });
    dare(room);
    expect(phaseOf(room)).toBe('dared');
  });

  test('also when a bigger match is down to two players', () => {
    const room = createRoom({ ...rules, ...withDares }, seed, start, 3);
    for (const name of ['Adit', 'Rani', 'Budi']) join(room, { name }, start);
    handle(room, 0, { type: 'start' }, start, [0, 1, 2]);
    expect(join(room, { name: 'Sari' }, start).ok).toBe(false);
    handle(room, 2, { type: 'leave' }, start, [0, 1, 2]);
    expect(join(room, { name: 'Sari' }, start)).toMatchObject({ ok: true, seat: 2 });
    expect(room.game.out).toEqual([false, false, true]);
    expect(room.game.judge).toEqual({ seat: 2, away: false });
  });

  test('a judge coming or leaving does not give the player on turn more time', () => {
    const room = createRoom({ ...rules, ...withDares, timer: 20 }, seed, start);
    for (const name of ['Adit', 'Rani', 'Budi']) join(room, { name }, start);
    presence(room, [0, 1, 2], start);
    const { deadline } = room;
    handle(room, 2, { type: 'leave' }, start + 5_000, [0, 1, 2]);
    join(room, { name: 'Sari' }, start + 6_000);
    expect(room.deadline).toBe(deadline);
  });

  test('the seat comes and goes with the WANI! cards, but nobody loses it', () => {
    const change = (room: RoomRecord, dare: Rules['dare']) =>
      handle(room, 0, { type: 'rules', rules: { ...rules, dare } }, start, [0, 1]);
    const room = createRoom(rules, seed, start);
    join(room, { name: 'Adit' }, start);
    change(room, 'together');
    expect(room.names).toEqual(['Adit', null, null]);
    change(room, 'off');
    expect(room.names).toEqual(['Adit', null]);

    // Two who wait for a judge can play at once without the cards.
    const waiting = fullRoom(withDares);
    change(waiting, 'off');
    expect(waiting.names).toEqual(['Adit', 'Rani']);
    expect(phaseOf(waiting)).toBe('turn');

    const over = judged();
    over.game = { ...over.game, phase: 'matchOver' };
    change(over, 'off');
    expect(over.names).toEqual(['Adit', 'Rani', 'Budi']);
    expect(handle(over, 0, { type: 'next' }, start, [0, 1, 2]).ok).toBe(true);
    expect(over.game).toMatchObject({ phase: 'turn', judge: null });
    handle(over, 2, { type: 'leave' }, start, [0, 1, 2]);
    expect(over.names).toEqual(['Adit', 'Rani']);
    expect(phaseOf(over)).toBe('turn');
  });

  test('a match for two saved before there were judges goes on, and has a seat for one', () => {
    const room = fullRoom();
    const game = { ...room.game, rules: { ...room.game.rules, ...withDares }, judge: undefined };
    const saved = restore(JSON.stringify({ ...room, game }));
    expect(saved.names).toEqual(['Adit', 'Rani', null]);
    dare(saved);
    expect(saved.game).toMatchObject({ phase: 'turn', turn: 1 });
    expect(join(saved, { name: 'Budi' }, start)).toMatchObject({ ok: true, seat: 2 });
  });
});

describe('a WANI! dare', () => {
  const everyone: Seat[] = [0, 1, 2, 3];

  // Four players; seat 0 dared seat 1, who accepted, so 2 and 3 are the jury.
  function judging(overrides: Partial<Rules> = {}): RoomRecord {
    const room = createRoom({ ...rules, dare: 'together', ...overrides }, seed, start, 4);
    for (const name of ['Adit', 'Rani', 'Budi', 'Sari']) join(room, { name }, start);
    handle(room, 0, { type: 'start' }, start, everyone);
    presence(room, everyone, start);
    const dare = { challenge: 7, from: 0 as Seat, votes: [null, null, null, null] };
    room.game = { ...room.game, phase: 'dared', turn: 1, dare };
    const answer = { type: 'answerDare', brave: true, rev: room.game.rev } as const;
    expect(handle(room, 1, answer, start, everyone).ok).toBe(true);
    return room;
  }
  const vote = (room: RoomRecord, seat: Seat, success: boolean, now: number) =>
    handle(room, seat, { type: 'vote', success, challenge: 7 }, now, everyone);

  test('the jury gets a minute, even without a turn timer, and a vote does not extend it', () => {
    const room = judging();
    expect(room.deadline).toBe(start + 60_000);
    expect(vote(room, 2, false, start + 10_000).ok).toBe(true);
    expect(room.game.phase).toBe('judging');
    expect(room.deadline).toBe(start + 60_000);
    expect(nextAlarm(room)).toBe(start + 60_000);
  });

  test('the host can give the jury more or less time', () => {
    expect(judging({ juryTime: 30 }).deadline).toBe(start + 30_000);
    expect(judging({ juryTime: 180, timer: 20 }).deadline).toBe(start + 180_000);
  });

  test('when the minute is over, the votes cast decide', () => {
    const room = judging();
    vote(room, 2, false, start + 10_000);
    const events = wake(room, start + 60_000) ?? [];
    expect(events).toContainEqual({ type: 'judged', seat: 1, success: false, yes: 0, no: 1 });
    expect(room.game).toMatchObject({ phase: 'turn', turn: 2 });
    expect(room.deadline).toBeNull();
  });

  test('once settled, the turn timer takes over again', () => {
    const room = judging({ timer: 20 });
    vote(room, 3, true, start + 30_000);
    expect(room.game.phase).toBe('reward');
    expect(room.deadline).toBe(start + 50_000);
  });

  test('two votes sent at the same moment both count', () => {
    const room = judging();
    expect(vote(room, 2, false, start).ok).toBe(true);
    expect(vote(room, 3, false, start).ok).toBe(true);
    expect(room.game.phase).toBe('turn');
  });

  test('votes are not in what players and spectators get', () => {
    const room = judging();
    vote(room, 2, false, start);
    const audience = { online: everyone, spectators: 1 };
    for (const message of [stateFor(room, 1, []), spectatorStateFor(room, [], audience)]) {
      expect(message.view.dare).toEqual({
        challenge: 7,
        from: 0,
        voted: [false, false, true, false],
      });
    }
  });

  test('a pause keeps the time the jury had left', () => {
    const room = judging();
    presence(room, [0, 1, 2], start + 20_000);
    expect(room.game.phase).toBe('paused');
    presence(room, everyone, start + 90_000);
    expect(room.game.phase).toBe('judging');
    expect(room.deadline).toBe(start + 90_000 + 40_000);
  });

  test('a jury time cut short by a pause is not left to the next turn', () => {
    // The juror who is away settles the vote by not coming back.
    const settled = judging();
    vote(settled, 2, false, start);
    presence(settled, [0, 1, 2], start);
    handle(settled, 0, { type: 'end' }, start + pauseLimit, [0, 1, 2]);
    expect(settled.game).toMatchObject({ phase: 'turn', turn: 2 });
    expect(settled.deadline).toBeNull();

    // The dared player does not come back, so the dare is off.
    const dropped = judging({ timer: 20 });
    presence(dropped, [0, 2, 3], start);
    handle(dropped, 0, { type: 'end' }, start + pauseLimit, [0, 2, 3]);
    expect(dropped.game).toMatchObject({ phase: 'turn', turn: 2, dare: null });
    expect(dropped.deadline).toBe(start + pauseLimit + 20_000);
  });
});

describe('a room of Siji Ngitung', () => {
  const counting = { game: 'ngitung', timer: 20 } as const;
  const act = (room: RoomRecord, message: Parameters<typeof handle>[2], now = start) => {
    const seat = room.game.turn;
    const change = handle(room, seat, message, now, [0, 1]);
    if (!change.ok) throw new Error(`${message.type} refused: ${change.code}`);
  };
  // Seat `turn` has drawn and must now put a card on the shelf.
  function placing(now = start) {
    const room = fullRoom(counting);
    act(room, { type: 'draw', rev: room.game.rev }, now);
    act(room, { type: 'endTurn', rev: room.game.rev }, now);
    return room;
  }
  const firstCard = (room: RoomRecord) => room.game.hands[room.game.turn]?.[0]?.id ?? '';

  test('a round can be played to its end with the messages of the players', () => {
    const room = fullRoom(counting);
    for (let step = 0; step < 2_000 && room.game.phase !== 'matchOver'; step++) {
      const { view, rev } = stateFor(room, room.game.turn, []);
      const [match] = matchesFor(view.shelf, view.hand);
      const matched = view.shelf.some((spot) => spot.matched.length > 0);
      if (view.phase === 'place') act(room, { type: 'place', cardId: firstCard(room), rev });
      else if (match) act(room, { type: 'match', ...match, rev });
      else act(room, { type: matched || view.drew ? 'endTurn' : 'draw', rev });
    }
    expect(room.game.phase).toBe('matchOver');
  });

  test('putting a card down has a turn time of its own, and running out passes the turn', () => {
    const room = placing(start + 15_000);
    const { turn } = room.game;
    expect(room.deadline).toBe(start + 35_000);
    wake(room, start + 35_000);
    expect(room.game).toMatchObject({ phase: 'turn', turn: other(turn), owed: 0 });
    expect(room.deadline).toBe(start + 55_000);
  });

  test('a pause goes back to the card that must be put down, with the time left', () => {
    const room = placing();
    presence(room, [room.game.turn], start + 5_000);
    expect(room.game).toMatchObject({ phase: 'paused', pausedFrom: 'place' });
    presence(room, [0, 1], start + 60_000);
    expect(room.game).toMatchObject({ phase: 'place', owed: 1 });
    expect(room.deadline).toBe(start + 75_000);
  });

  test('a move sent twice counts once', () => {
    const room = placing();
    const { rev, turn } = room.game;
    const move = { type: 'place', cardId: firstCard(room), rev } as const;
    act(room, move);
    expect(handle(room, turn, move, start, [0, 1])).toEqual({ ok: false, code: 'stale_rev' });
  });

  test('a spectator sees the shelf, and no hand', () => {
    const room = placing();
    const message = spectatorStateFor(room, [], { online: [0, 1], spectators: 1 });
    expect(message.view.shelf).toEqual(room.game.shelf);
    const text = JSON.stringify(message);
    for (const { id } of room.game.hands.flat()) expect(text).not.toContain(`"${id}"`);
  });

  test('the host switches games between matches', () => {
    const room = fullRoom();
    handle(room, 1, { type: 'leave' }, start, [0, 1]);
    const change = { type: 'rules', rules: { ...rules, ...counting } } as const;
    expect(handle(room, 0, change, start, [0, 1]).ok).toBe(true);
    handle(room, 0, { type: 'next' }, start, [0, 1]);
    expect(room.game.phase).toBe('turn');
    expect(room.game.shelf).toHaveLength(2);
  });
});

describe('a room of Siji Nolak', () => {
  const refusing = { game: 'nolak', timer: 20 } as const;
  const act = (room: RoomRecord, message: Parameters<typeof handle>[2], now = start) => {
    const seat = room.game.turn;
    const change = handle(room, seat, message, now, [0, 1]);
    if (!change.ok) throw new Error(`${message.type} refused: ${change.code}`);
  };
  const firstPlate = (room: RoomRecord) => room.game.plates[0]?.card.id ?? '';

  test('a round can be played to its end with the messages of the players', () => {
    const room = fullRoom(refusing);
    for (let step = 0; step < 200 && room.game.phase !== 'matchOver'; step++) {
      const { view, rev } = stateFor(room, room.game.turn, []);
      const cardId = view.plates[0]?.card.id ?? '';
      if (step === 3) act(room, { type: 'force', rev });
      else if (view.forced || step % 3 === 0) act(room, { type: 'take', cardId, rev });
      else act(room, { type: view.tea[view.seat] ? 'refuse' : 'take', cardId, rev });
    }
    expect(room.game.phase).toBe('matchOver');
    expect(room.game.plates).toHaveLength(1);
  });

  test('running out of time refuses, or takes after "Siji!"', () => {
    const room = fullRoom(refusing);
    const { turn } = room.game;
    wake(room, start + 20_000);
    expect(room.game).toMatchObject({ turn: other(turn), forced: false });
    expect(room.game.tea[turn]).toBe(6);
    act(room, { type: 'force', rev: room.game.rev }, start + 25_000);
    expect(room.deadline).toBe(start + 45_000);
    wake(room, start + 45_000);
    expect(room.game).toMatchObject({ turn: other(turn), forced: false });
    expect(room.game.taken[turn]).toHaveLength(1);
  });

  test('a pause keeps "Siji!" waiting for the same player', () => {
    const room = fullRoom(refusing);
    act(room, { type: 'force', rev: room.game.rev });
    const { turn } = room.game;
    presence(room, [other(turn)], start + 5_000);
    expect(room.game).toMatchObject({ phase: 'paused', forced: true });
    presence(room, [0, 1], start + 60_000);
    expect(room.game).toMatchObject({ phase: 'turn', turn, forced: true });
    expect(room.deadline).toBe(start + 75_000);
  });

  test('a move sent twice counts once', () => {
    const room = fullRoom(refusing);
    const { rev, turn } = room.game;
    const move = { type: 'refuse', cardId: firstPlate(room), rev } as const;
    act(room, move);
    expect(handle(room, turn, move, start, [0, 1])).toEqual({ ok: false, code: 'stale_rev' });
  });

  test('players and spectators never get the deck or the cards aside', () => {
    const room = fullRoom(refusing);
    const messages = [
      stateFor(room, 0, []),
      stateFor(room, 1, []),
      spectatorStateFor(room, [], { online: [0, 1], spectators: 1 }),
    ];
    for (const message of messages) {
      expect(message.view.plates).toEqual(room.game.plates);
      const text = JSON.stringify(message);
      for (const { id } of [...room.game.drawPile, ...room.game.aside]) {
        expect(text).not.toContain(`"${id}"`);
      }
    }
  });
});

describe('a room of Siji-do', () => {
  const racing = { game: 'sijido', timer: 20 } as const;
  const act = (room: RoomRecord, message: Parameters<typeof handle>[2], now = start) => {
    const change = handle(room, room.game.turn, message, now, [0, 1]);
    if (!change.ok) throw new Error(`${message.type} refused: ${change.code}`);
  };
  const seat = (room: RoomRecord, names: string[]) =>
    names.map((name) => join(room, { name }, start).ok);
  // Until someone has a 6: with every pawn in its cart, the other rolls just pass the turn.
  const rollSix = (room: RoomRecord, now = start) => {
    while (!room.game.race?.die) act(room, { type: 'roll', rev: room.game.rev }, now);
  };

  test('a round can be played to its end with the messages of the players', () => {
    const room = fullRoom(racing);
    for (let step = 0; step < 3_000 && room.game.phase !== 'matchOver'; step++) {
      const { view, rev } = stateFor(room, room.game.turn, []);
      const [first] = view.race ? raceMoves(view.race, view.seat) : [];
      if (!first) act(room, { type: 'roll', rev });
      else if (view.race && canMakeOne(view.race, view.seat)) {
        act(room, { type: 'makeOne', rev });
      } else act(room, { type: 'move', pawn: first.pawn, rev });
    }
    expect(room.game.phase).toBe('matchOver');
  });

  test('running out of time plays the whole turn, the die included', () => {
    const room = fullRoom(racing);
    rollSix(room, start + 5_000);
    const { turn } = room.game;
    expect(room.deadline).toBe(start + 25_000);
    wake(room, start + 25_000);
    expect(room.game).toMatchObject({ turn: other(turn), race: { die: null } });
    expect(room.deadline).toBe(start + 45_000);
  });

  test('a pause keeps the die on the table', () => {
    const room = fullRoom(racing);
    rollSix(room);
    const die = room.game.race?.die;
    const { turn } = room.game;
    presence(room, [other(turn)], start + 5_000);
    expect(room.game.phase).toBe('paused');
    presence(room, [0, 1], start + 60_000);
    expect(room.game).toMatchObject({ phase: 'turn', turn, race: { die } });
    expect(room.deadline).toBe(start + 75_000);
  });

  test('a roll sent twice counts once', () => {
    const room = fullRoom(racing);
    const { rev, turn } = room.game;
    act(room, { type: 'roll', rev });
    const again = handle(room, turn, { type: 'roll', rev }, start, [0, 1]);
    expect(again).toEqual({ ok: false, code: 'stale_rev' });
  });

  test('a fifth player finds no seat, however big the room is', () => {
    const room = createRoom({ ...rules, ...racing }, seed, start, 6);
    expect(seat(room, ['Adit', 'Rani', 'Budi', 'Sari', 'Tono'])).toEqual([
      true,
      true,
      true,
      true,
      false,
    ]);
    expect(handle(room, 0, { type: 'start' }, start, [0, 1, 2, 3]).ok).toBe(true);
    expect(room.game.race?.seats).toHaveLength(4);
  });

  test('the host cannot pick it with five players in the room', () => {
    const room = createRoom(rules, seed, start, 6);
    seat(room, ['Adit', 'Rani', 'Budi', 'Sari', 'Tono']);
    const pick = { type: 'rules', rules: { ...rules, ...racing } } as const;
    expect(handle(room, 0, pick, start, [0])).toEqual({ ok: false, code: 'illegal_action' });
    handle(room, 4, { type: 'leave' }, start, [0]);
    expect(handle(room, 0, pick, start, [0]).ok).toBe(true);
  });

  test('spectators see the board and the die', () => {
    const room = fullRoom(racing);
    rollSix(room);
    const { view } = spectatorStateFor(room, [], { online: [0, 1], spectators: 1 });
    expect(view.race).toEqual(room.game.race);
    expect(JSON.stringify(view)).not.toContain('rngState');
  });
});

describe('a room of Siji Juragan', () => {
  const trading = { game: 'juragan', timer: 30 } as const;
  const seconds = 1_000;
  const names = ['Adit', 'Rani', 'Budi'];
  const everyone = names.map((_, seat) => seat as Seat);

  function marketRoom(overrides: Partial<Rules> = {}) {
    const room = createRoom({ ...rules, ...trading, ...overrides }, seed, start, names.length);
    for (const name of names) join(room, { name }, start);
    presence(room, everyone, start);
    expect(handle(room, 0, { type: 'start' }, start, everyone).ok).toBe(true);
    return room;
  }
  function change(room: RoomRecord, game: Partial<GameState>, market: Partial<Market> = {}) {
    if (!room.game.market) throw new Error('expected a market');
    room.game = { ...room.game, ...game, market: { ...room.game.market, ...market } };
  }
  const act = (room: RoomRecord, message: Parameters<typeof handle>[2], now = start) => {
    const done = handle(room, room.game.turn, message, now, everyone);
    if (!done.ok) throw new Error(`${message.type} refused: ${done.code}`);
  };
  const anyMove = (room: RoomRecord, step: number) => {
    const { market, phase, turn, rev } = room.game;
    const moves = market ? marketMoves(market, phase, turn) : [];
    const move = moves[(step * 7) % moves.length];
    if (!move) throw new Error(`No move in ${phase}`);
    return { ...move, rev } as Parameters<typeof handle>[2];
  };
  // Seat 0 has the first property and seat 1 the second, and seat 0 may close its turn.
  const closing = (room: RoomRecord) => {
    const properties = (room.game.market?.properties ?? []).map((property, index) =>
      index < 2 ? { owner: index as Seat, level: 0, pawned: false } : property,
    );
    change(room, { phase: 'closing', turn: 0 }, { seats: [0, 1, 2], properties });
  };
  const offer = (room: RoomRecord, now: number) =>
    act(room, { type: 'offerSwap', give: 0, take: 1, rev: room.game.rev }, now);

  test('a match can be played to its end with the messages of the players', () => {
    const room = marketRoom();
    for (let step = 0; step < 3_000 && room.game.phase !== 'matchOver'; step++) {
      act(room, anyMove(room, step));
    }
    expect(room.game.phase).toBe('matchOver');
    expect(room.deadline).toBeNull();
  });

  test('a decision keeps the time of the roll before it', () => {
    const room = marketRoom();
    change(room, { phase: 'buy' }, { cells: [1, 1, 1], doubles: 1 });
    room.deadline = start + 30 * seconds;
    act(room, { type: 'buy', rev: room.game.rev }, start + 20 * seconds);
    expect(room.game.phase).toBe('turn');
    expect(room.deadline).toBe(start + 30 * seconds);
    act(room, { type: 'roll', rev: room.game.rev }, start + 29 * seconds);
    expect(room.deadline).toBe(start + 59 * seconds);
  });

  test('thinking as long as possible, a turn takes at most 2 minutes and 20 seconds', () => {
    const room = marketRoom();
    let now = start;
    let began = start;
    let longest = 0;
    const player = () => room.game.market?.offer?.from ?? room.game.turn;
    for (let step = 0; step < 3_000 && room.game.phase !== 'matchOver'; step++) {
      const before = player();
      now = (room.deadline ?? now) - 1;
      act(room, anyMove(room, step), now);
      if (player() === before) continue;
      longest = Math.max(longest, now - began);
      began = now;
    }
    expect(room.game.phase).toBe('matchOver');
    expect(longest).toBeGreaterThan(60 * seconds);
    expect(longest).toBeLessThanOrEqual(140 * seconds);
  });

  test('a swap has to be answered in 20 seconds, also without a turn timer', () => {
    const room = marketRoom({ timer: 0 });
    closing(room);
    expect(room.deadline).toBeNull();
    offer(room, start);
    expect(room.game).toMatchObject({ phase: 'offer', turn: 1 });
    expect(room.deadline).toBe(start + offerTime);
    wake(room, start + offerTime);
    expect(room.game).toMatchObject({ phase: 'turn', turn: 1, timeouts: [0, 0, 0] });
    expect(room.deadline).toBeNull();
  });

  test('whoever answers a swap and then has their own turn gets the full time for it', () => {
    const room = marketRoom();
    closing(room);
    offer(room, start);
    const answer = { type: 'answerSwap', accept: false, rev: room.game.rev } as const;
    act(room, answer, start + 15 * seconds);
    expect(room.game).toMatchObject({ phase: 'turn', turn: 1 });
    expect(room.deadline).toBe(start + 45 * seconds);
  });

  test('a player leaving does not give the one on turn more time', () => {
    const room = marketRoom();
    change(room, { turn: 0 });
    handle(room, 2, { type: 'leave' }, start + 10 * seconds, everyone);
    expect(room.game).toMatchObject({ phase: 'turn', turn: 0 });
    expect(room.deadline).toBe(start + 30 * seconds);
  });

  test('running out of time plays the whole turn', () => {
    const room = marketRoom();
    const { turn } = room.game;
    wake(room, start + 30 * seconds);
    expect(room.game.phase).toBe('turn');
    expect(room.game.turn).not.toBe(turn);
    expect(room.deadline).toBe(start + 60 * seconds);
  });

  test('a pause keeps an offer and the time to answer it', () => {
    const room = marketRoom();
    closing(room);
    offer(room, start);
    presence(room, [0, 2], start + 5 * seconds);
    expect(room.game.phase).toBe('paused');
    presence(room, everyone, start + 60 * seconds);
    expect(room.game).toMatchObject({ phase: 'offer', turn: 1 });
    expect(room.deadline).toBe(start + 75 * seconds);
  });

  test('when the one on turn leaves during a pause, the next player gets the full time', () => {
    const room = marketRoom();
    change(room, { turn: 0 });
    presence(room, [0, 1], start + 25 * seconds);
    handle(room, 0, { type: 'leave' }, start + 30 * seconds, [0, 1]);
    presence(room, everyone, start + 40 * seconds);
    expect(room.game).toMatchObject({ phase: 'turn', turn: 1 });
    expect(room.deadline).toBe(start + 70 * seconds);
  });

  test('a bankrupt player keeps the seat, and plays again in the next match', () => {
    const room = marketRoom();
    // Seat 0 owes seat 1 more than it has, and the bank lends nothing more.
    const properties = (room.game.market?.properties ?? []).map((_, index) => ({
      owner: index < 2 ? (index as Seat) : null,
      level: 0,
      pawned: index === 0,
    }));
    const broke = { properties, coins: [0, 50, 50], loans: [20, 0, 0], cells: [2, 0, 0] };
    change(room, { phase: 'rent', turn: 0 }, { ...broke, seats: [0, 1, 2] });
    act(room, { type: 'payRent', siji: false, rev: room.game.rev });
    expect(room.game).toMatchObject({ phase: 'turn', turn: 1, out: [true, false, false] });
    expect(room.names).toEqual(names);
    // Nobody has to wait for them any more.
    presence(room, [1, 2], start + 5 * seconds);
    expect(room.game.phase).toBe('turn');

    handle(room, 2, { type: 'leave' }, start + 6 * seconds, everyone);
    expect(room.game).toMatchObject({ phase: 'matchOver', winner: 1 });
    expect(handle(room, 0, { type: 'next' }, start + 7 * seconds, everyone).ok).toBe(true);
    expect(room.game.phase).toBe('turn');
    expect(room.game.out[0]).toBe(false);
  });

  test('a match from when the laps were counted is over as well', () => {
    const room = marketRoom();
    const older = JSON.parse(JSON.stringify(room)) as { game: { market: { fallen?: unknown } } };
    delete older.game.market.fallen;
    expect(restore(JSON.stringify(older)).game).toMatchObject({ phase: 'lobby', market: null });
  });

  test('a match on an older board is over, and its players can start another', () => {
    const room = marketRoom();
    expect(restore(JSON.stringify(room))).toEqual(room);
    const properties = (room.game.market?.properties ?? []).slice(0, 20);
    change(room, {}, { properties });
    const restored = restore(JSON.stringify(room));
    expect(restored.game.market).toBeNull();
    expect(restored.names).toEqual(names);
    expect(handle(restored, 0, { type: 'start' }, start, everyone).ok).toBe(true);
    expect(restored.game).toMatchObject({ phase: 'turn', market: { lap: 1 } });
  });

  test('a player who comes back sees every payment so far, and so do spectators', () => {
    const room = marketRoom();
    for (let step = 0; step < 60; step++) act(room, anyMove(room, step));
    const ledger = room.game.market?.ledger ?? [];
    expect(ledger.length).toBeGreaterThan(10);
    expect(stateFor(room, 1, []).view.market?.ledger).toEqual(ledger);
    const watching = spectatorStateFor(room, [], { online: everyone, spectators: 1 });
    expect(watching.view.market?.ledger).toEqual(ledger);
    expect(JSON.stringify(watching)).not.toContain('rngState');
  });
});

describe('bots in the empty seats', () => {
  // Adit alone in a room, with bots in the other seats.
  function roomWithBots(overrides: Partial<Rules> = {}, seats = 4) {
    const room = createRoom({ ...rules, ...overrides }, seed, start, seats);
    join(room, { name: 'Adit' }, start);
    presence(room, [0], start);
    expect(handle(room, 0, { type: 'bots', level: 'hard' }, start, [0]).ok).toBe(true);
    return room;
  }
  const botsOf = (room: RoomRecord) => stateFor(room, 0, []).bots;
  const begin = (room: RoomRecord) => handle(room, 0, { type: 'start' }, start, [0]);

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('one person fills the room with bots and starts', () => {
    const room = roomWithBots();
    expect(botsOf(room)).toEqual({ seats: [1, 2, 3], level: 'hard' });
    expect(begin(room).ok).toBe(true);
    expect(room.game.phase).toBe('turn');
    expect(room.game.out).toEqual([false, false, false, false]);
    expect(stateFor(room, 0, [], { online: [0], spectators: 0 }).away).toBeUndefined();
  });

  test('without bots a room says nothing about them, and one person cannot start', () => {
    const room = roomWithBots();
    handle(room, 0, { type: 'bots', level: null }, start, [0]);
    expect(botsOf(room)).toBeUndefined();
    expect(begin(room).ok).toBe(false);
  });

  test('a friend takes the seat of a bot, and a two-seat room then starts by itself', () => {
    const room = roomWithBots();
    expect(join(room, { name: 'Rani' }, start)).toMatchObject({ ok: true, seat: 1 });
    expect(botsOf(room)?.seats).toEqual([2, 3]);

    const small = roomWithBots({}, 2);
    expect(small.game.phase).toBe('lobby');
    join(small, { name: 'Rani' }, start);
    expect(small.game.phase).toBe('turn');
    expect(botsOf(small)?.seats).toEqual([]);
  });

  test('there are never more players than the game takes', () => {
    const room = roomWithBots({}, 6);
    expect(botsOf(room)?.seats).toHaveLength(5);
    handle(room, 0, { type: 'rules', rules: { ...rules, game: 'sijido' } }, start, [0]);
    expect(botsOf(room)?.seats).toEqual([1, 2, 3]);
    expect(begin(room).ok).toBe(true);
  });

  test('only the host decides, and only between matches', () => {
    const room = roomWithBots();
    join(room, { name: 'Rani' }, start);
    expect(handle(room, 1, { type: 'bots', level: null }, start, [0, 1]).ok).toBe(false);
    begin(room);
    expect(handle(room, 0, { type: 'bots', level: null }, start, [0, 1]).ok).toBe(false);
  });

  test('bots and the rules that need people exclude each other', () => {
    const needy: Partial<Rules>[] = [{ teams: true }, { punishment: true }, { dare: 'together' }];
    for (const overrides of needy) {
      const changed = { ...rules, ...overrides };
      const room = createRoom(changed, seed, start, 4);
      join(room, { name: 'Adit' }, start);
      expect(handle(room, 0, { type: 'bots', level: 'easy' }, start, [0]).ok).toBe(false);
      expect(handle(roomWithBots(), 0, { type: 'rules', rules: changed }, start, [0]).ok).toBe(
        false,
      );
    }
  });

  test.each(['siji', 'ngitung', 'nolak', 'sijido', 'juragan'] as const)(
    'a match of %s is played to its end by the alarms, and again after that',
    (game) => {
      const room = roomWithBots({ game, timer: 20 });
      begin(room);
      let now = start;
      // The person never moves, so the turn timer does.
      const play = () => {
        for (let step = 0; step < 30_000 && room.game.phase !== 'matchOver'; step++) {
          const alarm = nextAlarm(room);
          if (alarm === null) throw new Error(`Stuck in ${room.game.phase}`);
          now = Math.max(now, alarm);
          const { rev } = room.game;
          // Also a move without events has to reach the players.
          expect(wake(room, now)).not.toBeNull();
          expect(room.game.rev).toBeGreaterThan(rev);
        }
        expect(room.game.phase).toBe('matchOver');
        expect(nextAlarm(room)).toBeNull();
      };
      play();
      expect(botsOf(room)?.seats).toEqual([1, 2, 3]);
      expect(handle(room, 0, { type: 'next' }, now, [0]).ok).toBe(true);
      play();
    },
    60_000,
  );

  // The bot in seat 1 is on turn, without a turn timer.
  function botOnTurn() {
    const room = roomWithBots();
    begin(room);
    room.game = { ...room.game, turn: 1 };
    presence(room, [], start);
    presence(room, [0], start);
    return room;
  }

  test('a bot waits for the people to come back, and then takes its time', () => {
    const room = botOnTurn();
    presence(room, [], start);
    expect(room.game.phase).toBe('paused');
    expect(nextAlarm(room)).toBe(start + cleanupDelay);
    const later = start + 60_000;
    presence(room, [0], later);
    expect(nextAlarm(room)).toBeGreaterThanOrEqual(later + botTimes.move[0]);
    expect(nextAlarm(room)).toBeLessThanOrEqual(later + botTimes.move[1]);
  });

  test('a bot moves at a whole millisecond', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.123456789);
    expect(Number.isInteger(nextAlarm(botOnTurn()))).toBe(true);
  });

  test('bots stop while the last person, who is out, is not connected', () => {
    const room = botOnTurn();
    room.game = { ...room.game, out: [true, false, false, false] };
    expect(nextAlarm(room)).toBeLessThan(start + cleanupDelay);
    presence(room, [], start);
    expect(nextAlarm(room)).toBe(start + cleanupDelay);
    presence(room, [0], start);
    expect(nextAlarm(room)).toBeLessThan(start + cleanupDelay);
  });

  test('a bot catches someone who forgot "Siji!", after the head start', () => {
    const room = botOnTurn();
    room.game = { ...room.game, turn: 1, catchable: 0 };
    room.catchableSince = start;
    presence(room, [], start);
    presence(room, [0], start);
    const alarm = nextAlarm(room) ?? 0;
    expect(alarm).toBeGreaterThanOrEqual(start + botTimes.catch[0]);
    expect(wake(room, alarm)).toContainEqual(expect.objectContaining({ type: 'caught' }));
  });

  test('a friend who joins after a match takes one seat, and the results keep the other bots', () => {
    const room = roomWithBots();
    begin(room);
    room.game = { ...room.game, phase: 'matchOver', winner: 0 };
    join(room, { name: 'Rani' }, start);
    expect(botsOf(room)?.seats).toEqual([2, 3]);
    handle(room, 0, { type: 'bots', level: null }, start, [0, 1]);
    expect(botsOf(room)).toEqual({ seats: [2, 3] });
    handle(room, 0, { type: 'next' }, start, [0, 1]);
    expect(room.game.out).toEqual([false, false, true, true]);
    expect(botsOf(room)).toBeUndefined();
  });

  test.each([false, true])(
    'once the last person leaves the bots, the room is back in the lobby (already out: %s)',
    (out) => {
      const room = roomWithBots({ game: 'juragan', timer: 30 });
      begin(room);
      if (out) room.game = { ...room.game, turn: 1, out: [true, false, false, false] };
      expect(handle(room, 0, { type: 'leave' }, start, [0])).toEqual({ ok: true, events: [] });
      expect(room.game.phase).toBe('lobby');
      presence(room, [], start);
      expect(nextAlarm(room)).toBe(start + cleanupDelay);
      expect(botsOf(room)).toBeUndefined();
      // The seats are free again for whoever still has the link.
      expect(join(room, { name: 'Rani' }, start)).toMatchObject({ ok: true, seat: 0 });
    },
  );

  test('someone who leaves a match is not replaced until the next one', () => {
    const room = roomWithBots();
    join(room, { name: 'Rani' }, start);
    begin(room);
    handle(room, 1, { type: 'leave' }, start, [0, 1]);
    expect(room.game.out[1]).toBe(true);
    expect(botsOf(room)?.seats).toEqual([2, 3]);
  });
});
