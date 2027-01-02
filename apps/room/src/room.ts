import {
  apply,
  createGame,
  hasDares,
  isOutdated,
  lacksJudge,
  sameTeam,
  seatLimit,
  spectatorView,
  viewFor,
} from '@siji/engine';
import type { Action, GameEvent, GameState, Judge, Rules, Seat } from '@siji/engine';
import {
  botAction,
  catchDelay,
  chatLimit,
  matchTime,
  needsPeople,
  pauseAllowance,
  pauseLimit,
  phaseTime,
  planBot,
  restartsClock,
  roomCodeAlphabet,
  roomCodeLength,
  spectatorLimit,
} from '@siji/protocol';
import type { Level } from '@siji/bot';
import type { BotPlan, ChatMessage, ClientMessage, ErrorCode, ServerMessage } from '@siji/protocol';

// The online room's rules, without I/O: the PartyServer adapter stores the record and calls these.
export type RoomRecord = {
  game: GameState;
  // One per seat. Two players with WANI! cards get a third seat, past those of the game, for
  // someone who only judges.
  names: (string | null)[];
  tokens: (string | null)[];
  deadline: number | null; // the turn timer, epoch milliseconds
  remaining: number | null; // turn time left, kept while the game is paused
  // The match time: when it runs out, or what is left of it while the game is paused. Missing in
  // a room saved before the rule existed.
  matchEnds?: number | null;
  matchLeft?: number | null;
  pauseEnds: number | null; // from then on the player still here may end the match
  // Who the pause is waiting for, and since when. Missing in a room saved before the allowance
  // existed, like the time each seat has used of it in this match.
  away?: { seats: Seat[]; since: number } | null;
  pauseUsed?: number[];
  catchableSince: number;
  emptySince: number | null; // nobody connected since then
  chat?: ChatLine[]; // missing until the first message
  // Missing until the host asks for bots. `level`: how good they are, or null for none in the next
  // match; `seats`: where they play; `next`: what one of them does, and when.
  bots?: {
    level: Level | null;
    seats: Seat[];
    next: (Pick<BotPlan, 'seat' | 'type'> & { at: number }) | null;
  };
};

// `to`: the tokens of the players who may read it, null for everyone in the room. Tokens rather
// than seats, so whoever takes over a seat cannot read what a team said before.
type ChatLine = Omit<ChatMessage, 'team'> & { at: number; to: string[] | null };

export type Change = { ok: true; events: GameEvent[] } | { ok: false; code: ErrorCode };
type Move = Exclude<ClientMessage, { type: 'join' | 'watch' | 'chat' | 'close' }>;

export const cleanupDelay = 30 * 60_000;
const seatsOf = (room: RoomRecord) => room.tokens.map((_, index) => index as Seat);
const seated = (room: RoomRecord) => seatsOf(room).filter((seat) => room.tokens[seat] !== null);
// Whether someone new must first confirm their age. A returning player already has.
export const needsAge = (room: RoomRecord, { adult }: { adult?: true }) =>
  room.game.rules.adult && !adult;

// The first seated player starts matches and sets the rules.
const hostOf = (room: RoomRecord): Seat | undefined => seated(room)[0];
export const mayClose = (room: RoomRecord, seat: Seat) => hostOf(room) === seat;
// Seated players who are still in the current match.
const plays = (room: RoomRecord, seat: Seat) => room.game.out[seat] === false;
const playing = (room: RoomRecord) => seated(room).filter((seat) => plays(room, seat));

const betweenMatches = ({ game }: RoomRecord) =>
  game.phase === 'lobby' || game.phase === 'matchOver';

// Bots take the seats without a person, as many as the game has room for.
function seatBots(room: RoomRecord) {
  if (!room.bots) return;
  const empty = seatsOf(room).filter((seat) => room.tokens[seat] === null);
  const places = room.bots.level ? seatLimit(room.game.rules) - seated(room).length : 0;
  room.bots.seats = empty.slice(0, places);
}

// The seat for the judge is there while two players need one. Whoever sits in it keeps it.
function fitJudgeSeat(room: RoomRecord) {
  const { hands, rules } = room.game;
  const needed = hands.length === 2 && hasDares(rules);
  const there = room.tokens.length > hands.length;
  if (needed && !there) {
    room.tokens.push(null);
    room.names.push(null);
  }
  if (!needed && there && room.tokens.at(-1) === null) {
    room.tokens.pop();
    room.names.pop();
  }
}

function startMatch(room: RoomRecord, now: number, online: Seat[]): Change {
  seatBots(room);
  const { hands, rules, turn } = room.game;
  const people = seated(room);
  const players = people.filter((seat) => seat < hands.length);
  const seats = [...players, ...(room.bots?.seats ?? [])].sort((a, b) => a - b);
  const judge = people.find((seat) => seat >= hands.length);
  const judges = judge !== undefined && hasDares(rules);
  const extra = judges ? { judge: { seat: judge, away: !online.includes(judge) } } : {};
  return run(room, turn, { type: 'start', seats, ...extra }, now);
}

// A room for two starts by itself once everyone it needs is in; bigger rooms wait for `start`.
function startIfFull(room: RoomRecord, now: number, online: Seat[]): GameEvent[] {
  const { hands, phase } = room.game;
  const full = room.tokens.every((token) => token !== null);
  if (hands.length !== 2 || phase !== 'lobby' || !full) return [];
  const started = startMatch(room, now, online);
  return started.ok ? started.events : [];
}

// Bots only play while someone is here to see it.
function planNext(room: RoomRecord, events: GameEvent[], now: number) {
  const { bots } = room;
  if (!bots) return;
  const { level, seats } = bots;
  const plan = level && room.emptySince === null ? planBot(room.game, seats, level, events) : null;
  bots.next = plan && { seat: plan.seat, type: plan.type, at: now + plan.wait };
}

export function createRoom(rules: Rules, rngState: number[], now: number, seats = 2): RoomRecord {
  const room: RoomRecord = {
    game: createGame(rules, rngState, seats),
    names: Array.from({ length: seats }, () => null),
    tokens: Array.from({ length: seats }, () => null),
    deadline: null,
    remaining: null,
    matchEnds: null,
    matchLeft: null,
    pauseEnds: null,
    catchableSince: 0,
    emptySince: now,
  };
  fitJudgeSeat(room);
  return room;
}

// A room as it was saved. A match on an older board of Siji Juragan cannot go on, so its players
// are back in the lobby.
export function restore(saved: string): RoomRecord {
  const room = JSON.parse(saved) as RoomRecord;
  if (isOutdated(room.game.market)) backToLobby(room);
  fitJudgeSeat(room);
  return room;
}

// The match is gone, and with it the bots: the host can ask for them again.
function backToLobby(room: RoomRecord) {
  const { rules, rngState, hands } = room.game;
  room.game = createGame(rules, rngState, hands.length);
  room.deadline = null;
  room.remaining = null;
  room.matchEnds = null;
  room.matchLeft = null;
  room.pauseEnds = null;
  room.away = null;
  delete room.bots;
}

// Mixes fresh random words into the generator. Every host does this before each message and alarm:
// the dice are open and the generator is not cryptographic, so its next numbers must not follow
// from the ones before.
export function stir(room: RoomRecord, fresh: number[]) {
  const rngState = room.game.rngState.map((word, index) => (word ^ (fresh[index] ?? 0)) >>> 0);
  room.game = { ...room.game, rngState };
}

const randomByte = () => crypto.getRandomValues(new Uint8Array(1))[0] ?? 255;

// Rejection sampling keeps every character equally likely. A host without `crypto` passes its
// own source of random bytes.
export function randomCode(nextByte = randomByte) {
  let code = '';
  while (code.length < roomCodeLength) {
    const byte = nextByte();
    if (byte < 248) code += roomCodeAlphabet[byte % roomCodeAlphabet.length];
  }
  return code;
}

// A player token from 16 random bytes.
export function tokenFrom(bytes: ArrayLike<number>) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

const newToken = () => tokenFrom(crypto.getRandomValues(new Uint8Array(16)));

function restartTimer(room: RoomRecord, now: number) {
  const time = phaseTime(room.game.rules, room.game.phase);
  room.deadline = time === null ? null : now + time;
}

function run(room: RoomRecord, seat: Seat, action: Action, now: number): Change {
  const result = apply(room.game, seat, action);
  if (!result.ok) return result;
  const before = room.game;
  const { catchable: wasCatchable, pausedFrom, turn } = before;
  room.game = result.state;
  if (room.game.catchable !== null && room.game.catchable !== wasCatchable) {
    room.catchableSince = now;
  }
  if (restartsClock(before, room.game, action.type)) restartTimer(room, now);
  // Someone leaving during a pause can end a dare or a turn; what comes after gets its own time.
  const movedOn = room.game.pausedFrom !== pausedFrom || room.game.turn !== turn;
  if (room.game.pausedFrom && movedOn) {
    room.remaining = phaseTime(room.game.rules, room.game.pausedFrom);
  }
  if (result.events.some((event) => event.type === 'roundStarted')) {
    const time = matchTime(room.game.rules);
    room.matchEnds = time === null ? null : now + time;
  }
  if (room.game.phase === 'matchOver') {
    room.matchEnds = null;
    room.matchLeft = null;
    room.pauseEnds = null;
    room.away = null;
  }
  if (action.type === 'start') room.pauseUsed = seatsOf(room).map(() => 0);
  planNext(room, result.events, now);
  return { ok: true, events: result.events };
}

export function join(
  room: RoomRecord,
  input: { token?: string; name: string; adult?: true },
  now: number,
  // Given by a host without `crypto`; used only when a new player sits down.
  newPlayerToken = newToken(),
):
  | { ok: true; seat: Seat; token: string; events: GameEvent[] }
  | { ok: false; code: 'room_full' | 'adult_room' } {
  const returning = seatsOf(room).find((seat) => input.token && room.tokens[seat] === input.token);
  if (returning !== undefined) {
    return { ok: true, seat: returning, token: input.token ?? '', events: [] };
  }
  // New players sit down between matches only. During one there may be room for a judge, in a seat
  // that does not play.
  const judges = !betweenMatches(room) && lacksJudge(room.game);
  const seat = seatsOf(room).find(
    (other) => room.tokens[other] === null && !(judges && plays(room, other)),
  );
  // A room with more seats than its game takes players lets the rest watch.
  const full = seated(room).length >= seatLimit(room.game.rules);
  const open = judges || (betweenMatches(room) && !full);
  if (seat === undefined || !open) return { ok: false, code: 'room_full' };
  if (needsAge(room, input)) return { ok: false, code: 'adult_room' };

  const token = newPlayerToken;
  room.tokens[seat] = token;
  room.names[seat] = input.name;
  // The results still name the bots that played, so there only the one in this seat makes way.
  if (room.game.phase === 'lobby') seatBots(room);
  else if (room.bots) room.bots.seats = room.bots.seats.filter((bot) => bot !== seat);
  if (judges) changeJudge(room, { seat, away: false }, now);
  // The adapter reports who is online right after this.
  return { ok: true, seat, token, events: startIfFull(room, now, seatsOf(room)) };
}

export function handle(
  room: RoomRecord,
  seat: Seat,
  message: Move,
  now: number,
  online: Seat[],
): Change {
  switch (message.type) {
    case 'reveal':
      return { ok: false, code: 'illegal_action' };
    case 'next':
      if (room.game.phase === 'matchOver') return startMatch(room, now, online);
      return run(room, seat, { type: 'nextRound' }, now);
    case 'start':
      if (room.game.phase !== 'lobby' || hostOf(room) !== seat) {
        return { ok: false, code: 'illegal_action' };
      }
      return startMatch(room, now, online);
    case 'bots':
      return setBots(room, seat, message.level);
    case 'rules':
      if (hostOf(room) !== seat) return { ok: false, code: 'illegal_action' };
      // Everyone here came in knowing what kind of room it is.
      if (message.rules.adult !== Boolean(room.game.rules.adult)) {
        return { ok: false, code: 'illegal_action' };
      }
      // Nobody loses their seat to a game for fewer players.
      if (seated(room).length > seatLimit(message.rules)) {
        return { ok: false, code: 'illegal_action' };
      }
      if (room.bots?.level && needsPeople(message.rules)) {
        return { ok: false, code: 'illegal_action' };
      }
      return changeRules(room, message.rules, now, online);
    case 'catch':
      if (now - room.catchableSince < catchDelay) return { ok: false, code: 'illegal_action' };
      return run(room, seat, message, now);
    case 'end':
      return endWithout(room, now, online);
    case 'leave':
      return leave(room, seat, now);
    default:
      return run(room, seat, message, now);
  }
}

function changeRules(room: RoomRecord, rules: Rules, now: number, online: Seat[]): Change {
  const change = run(room, room.game.turn, { type: 'setRules', rules }, now);
  if (!change.ok) return change;
  fitJudgeSeat(room);
  if (room.game.phase === 'lobby') seatBots(room);
  // Two players who waited for a judge need nobody any more.
  return { ok: true, events: [...change.events, ...startIfFull(room, now, online)] };
}

const changeJudge = (room: RoomRecord, judge: Judge | null, now: number) =>
  run(room, room.game.turn, { type: 'judge', judge }, now);

// The host decides between matches whether bots take the empty seats.
function setBots(room: RoomRecord, seat: Seat, level: Level | null): Change {
  const allowed = hostOf(room) === seat && betweenMatches(room);
  if (!allowed || (level && needsPeople(room.game.rules))) {
    return { ok: false, code: 'illegal_action' };
  }
  room.bots = { level, seats: room.bots?.seats ?? [], next: null };
  if (room.game.phase === 'lobby') seatBots(room);
  return { ok: true, events: [] };
}

// The pause ran out: the players still here go on without those who are away. With two
// players that ends the match.
function endWithout(room: RoomRecord, now: number, online: Seat[]): Change {
  const waitedOut = room.pauseEnds !== null && now >= room.pauseEnds;
  const away = playing(room).filter((seat) => !online.includes(seat));
  if (room.game.phase !== 'paused' || !waitedOut || away.length === 0) {
    return { ok: false, code: 'illegal_action' };
  }
  room.pauseEnds = null;
  const events: GameEvent[] = [];
  for (const seat of away) {
    const result = removeFromMatch(room, seat, now);
    if (result.ok) events.push(...result.events);
  }
  // Everyone still in is here, so play goes on at once.
  events.push(...presence(room, online, now));
  return { ok: true, events };
}

function leave(room: RoomRecord, seat: Seat, now: number): Change {
  if (betweenMatches(room) || !plays(room, seat)) {
    const judged = !betweenMatches(room) && room.game.judge?.seat === seat;
    const change = judged ? changeJudge(room, null, now) : null;
    freeSeat(room, seat);
    if (room.game.phase === 'lobby') seatBots(room);
    return change ?? { ok: true, events: [] };
  }
  return removeFromMatch(room, seat, now);
}

// A player who is out of a match that goes on gives up the seat. In a match that ends, the
// seat stays, as with two players.
function removeFromMatch(room: RoomRecord, seat: Seat, now: number): Change {
  const result = run(room, seat, { type: 'forfeit' }, now);
  if (!result.ok || !room.game.out[seat]) return result;
  freeSeat(room, seat);
  // What happened in a match that is gone means nothing in the lobby.
  return room.game.phase === 'lobby' ? { ok: true, events: [] } : result;
}

function freeSeat(room: RoomRecord, seat: Seat) {
  room.tokens[seat] = null;
  room.names[seat] = null;
  fitJudgeSeat(room);
  // Bots do not play on by themselves. Results stay, for whoever still watches.
  if (seated(room).length === 0 && room.game.phase !== 'matchOver') backToLobby(room);
}

const chatBurst = 5;
const chatWindow = 10_000;

// In a match with teams, a message goes to the sender's team only: the other team never gets it.
export function say(
  room: RoomRecord,
  seat: Seat,
  text: string,
  now: number,
): { ok: true; id: number } | { ok: false; code: 'chat_too_fast' } {
  const chat = room.chat ?? [];
  const recent = chat.filter((line) => line.seat === seat && now - line.at < chatWindow);
  if (recent.length >= chatBurst) return { ok: false, code: 'chat_too_fast' };
  const to = room.game.teams
    ? room.tokens.flatMap((token, other) =>
        token !== null && sameTeam(room.game, seat, other as Seat) ? [token] : [],
      )
    : null;
  const id = (chat.at(-1)?.id ?? 0) + 1;
  const line = { id, seat, name: room.names[seat] ?? '', text, at: now, to };
  room.chat = [...chat, line].slice(-chatLimit);
  return { ok: true, id };
}

// What the player in this seat may read, from after the message with id `after`.
export function chatFor(room: RoomRecord, seat: Seat, after = 0): ChatMessage[] {
  const token = room.tokens[seat];
  if (!token) return [];
  return (room.chat ?? [])
    .filter((line) => line.id > after && (line.to === null || line.to.includes(token)))
    .map(({ id, seat, name, text, to }) => ({ id, seat, name, text, team: to !== null }));
}

const pauseLeft = (room: RoomRecord, seat: Seat) =>
  Math.max(0, pauseAllowance - (room.pauseUsed?.[seat] ?? 0));

// The pause so far comes off the allowance of everyone it waited for. Time after its end does
// not: by then the others could have gone on, and chose to wait.
function chargePause(room: RoomRecord, now: number) {
  const { away } = room;
  if (!away) return;
  const time = Math.max(0, Math.min(now, room.pauseEnds ?? now) - away.since);
  room.pauseUsed = seatsOf(room).map(
    (seat) => (room.pauseUsed?.[seat] ?? 0) + (away.seats.includes(seat) ? time : 0),
  );
  room.away = null;
}

// Called after a connection opens or closes: a seated player who is away pauses the game.
export function presence(room: RoomRecord, online: Seat[], now: number): GameEvent[] {
  room.emptySince = online.length === 0 ? (room.emptySince ?? now) : null;
  // Play does not wait for a judge, and there are no dares without one.
  const { judge } = room.game;
  if (judge) {
    room.game = { ...room.game, judge: { ...judge, away: !online.includes(judge.seat) } };
  }
  const events = pauseOrResume(room, online, now);
  // A bot that was about to move keeps its time, unless play has stopped.
  if (!room.bots?.next || room.emptySince !== null || room.game.phase === 'paused') {
    planNext(room, events, now);
  }
  return events;
}

function pauseOrResume(room: RoomRecord, online: Seat[], now: number): GameEvent[] {
  const missing = playing(room).filter((seat) => !online.includes(seat));
  const away = missing.length > 0;
  chargePause(room, now);

  if (away && room.game.phase !== 'paused') {
    const result = apply(room.game, 0, { type: 'pause' });
    if (!result.ok) return [];
    room.game = result.state;
    room.remaining = room.deadline === null ? null : room.deadline - now;
    room.deadline = null;
    room.matchLeft = room.matchEnds ? room.matchEnds - now : null;
    room.matchEnds = null;
    room.pauseEnds = now + Math.min(pauseLimit, ...missing.map((seat) => pauseLeft(room, seat)));
    room.away = { seats: missing, since: now };
    return result.events;
  }
  if (away) room.away = { seats: missing, since: now };

  if (!away && room.game.phase === 'paused') {
    const result = apply(room.game, 0, { type: 'resume' });
    if (!result.ok) return [];
    const { pausedFrom } = room.game;
    room.game = result.state;
    room.deadline = room.remaining === null ? null : now + room.remaining;
    // A juror who left during the pause can settle the vote now.
    if (room.game.phase !== pausedFrom) restartTimer(room, now);
    room.remaining = null;
    room.matchEnds = typeof room.matchLeft === 'number' ? now + room.matchLeft : null;
    room.matchLeft = null;
    room.pauseEnds = null;
    return result.events;
  }
  return [];
}

// The alarm went off: end the match time if it ran out, then play the timeout if the turn timer
// did, then the move of a bot if it is time for that. Null if nothing changed: a move can have no
// events, and the players still need to see it.
export function wake(room: RoomRecord, now: number): GameEvent[] | null {
  const { rev } = room.game;
  const events: GameEvent[] = [];
  const act = (type: 'timeUp' | 'timeout') => {
    const result = run(room, room.game.turn, { type }, now);
    if (result.ok) events.push(...result.events);
  };
  if (room.matchEnds && now >= room.matchEnds) {
    room.matchEnds = null;
    act('timeUp');
  }
  if (room.deadline !== null && now >= room.deadline) act('timeout');
  const { level, next } = room.bots ?? {};
  if (level && next && now >= next.at) {
    const result = run(room, next.seat, botAction(room.game, next, level), now);
    if (result.ok) events.push(...result.events);
    // A refused move would leave everyone waiting for the bot.
    else act('timeout');
  }
  return room.game.rev === rev ? null : events;
}

export function nextAlarm(room: RoomRecord): number | null {
  const times = [
    room.deadline,
    room.matchEnds ?? null,
    room.bots?.next?.at ?? null,
    room.emptySince === null ? null : room.emptySince + cleanupDelay,
  ];
  const set = times.filter((time) => time !== null);
  return set.length === 0 ? null : Math.min(...set);
}

export function expired(room: RoomRecord, now: number) {
  return room.emptySince !== null && now >= room.emptySince + cleanupDelay;
}

// Spectators never take a seat, so the limit is the only thing that turns one away.
export const canWatch = (spectators: number) => spectators < spectatorLimit;

// Who is connected: the seats with a player online, and how many people watch.
export type Audience = { online: Seat[]; spectators: number };

function news(room: RoomRecord, events: GameEvent[], { online, spectators }: Audience) {
  const deadline = room.game.phase === 'paused' ? room.pauseEnds : room.deadline;
  const away = playing(room).filter((player) => !online.includes(player));
  const host = hostOf(room);
  const { level, seats: bots = [] } = room.bots ?? {};
  return {
    rev: room.game.rev,
    events,
    names: room.names.map((name) => name ?? ''),
    ...(level || bots.length > 0 ? { bots: { seats: bots, ...(level ? { level } : {}) } } : {}),
    ...(away.length === 0 ? {} : { away }),
    ...(deadline === null ? {} : { deadline }),
    ...(room.matchEnds ? { matchEnds: room.matchEnds } : {}),
    ...(spectators === 0 ? {} : { spectators }),
    ...(host === undefined ? {} : { host }),
  };
}

export function stateFor(
  room: RoomRecord,
  seat: Seat,
  events: GameEvent[],
  audience: Audience = { online: seatsOf(room), spectators: 0 },
): Extract<ServerMessage, { type: 'state' }> {
  return { type: 'state', view: viewFor(room.game, seat), ...news(room, events, audience) };
}

export function spectatorStateFor(
  room: RoomRecord,
  events: GameEvent[],
  audience: Audience,
): Extract<ServerMessage, { type: 'spectate' }> {
  return { type: 'spectate', view: spectatorView(room.game), ...news(room, events, audience) };
}
