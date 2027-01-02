import { levels, type Level } from '@siji/bot';
import { colors, defaultRules, inPlay, isTrading, seatLimit, properties } from '@siji/engine';
import type {
  Action,
  ErrorCode as EngineErrorCode,
  GameEvent,
  GameState,
  Phase,
  PlayerView,
  Rules,
  Seat,
  SpectatorView,
} from '@siji/engine';
import * as v from 'valibot';

export * from './bots';

// 31 letters and digits that do not look alike (no 0, O, 1, I, L): about 28.6 million codes.
export const roomCodeAlphabet = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const roomCodeLength = 5;
export const roomCodePattern = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{5}$/;
export const nameMaxLength = 12;

// Server timing rules, shared by the online room and the single-device adapter.
export const catchDelay = 1_000;
export const pauseLimit = 120_000;
// All the pauses of one player in a match together, so dropping out again and again cannot hold
// it up forever.
export const pauseAllowance = 300_000;
// Siji Juragan: to answer a swap.
export const offerTime = 20_000;
// How long the players get in this phase, in milliseconds, or null without a limit. The jury and
// the answer to a swap always have one, so neither can hold up a match without a turn timer.
export function phaseTime({ timer, juryTime }: Rules, phase: Phase): number | null {
  // A room made before the rule existed lacks it.
  if (phase === 'judging') return (juryTime ?? defaultRules.juryTime) * 1_000;
  if (phase === 'offer') return offerTime;
  return timer && inPlay(phase) ? timer * 1_000 : null;
}
// Whether the clock starts again after this action, or keeps the time it had. It counts each
// decision, but in Siji Juragan a turn has many of those, so there it only starts with the turn,
// with every roll and with an offer: nobody can hold up the others by thinking over every step.
type Moment = Pick<GameState, 'rules' | 'phase' | 'turn'>;
export function restartsClock(before: Moment, after: Moment, action: Action['type']): boolean {
  if (['call', 'catch', 'timeUp'].includes(action)) return false;
  // A judge coming or leaving only matters to a dare that ends with it.
  if (action === 'judge') return before.phase !== after.phase;
  // The jury shares one time limit, so a vote or a juror leaving does not start it again.
  if (before.phase === 'judging' && after.phase === 'judging') return false;
  if (!isTrading(after.rules) || !inPlay(before.phase) || !inPlay(after.phase)) return true;
  const offering = [before.phase, after.phase].includes('offer') && before.phase !== after.phase;
  return action === 'roll' || offering || before.turn !== after.turn;
}
// How long a match may take, in milliseconds, or null without a limit. The rule is absent from a
// room or match saved before it existed.
export const matchTime = ({ match, duration }: Rules) =>
  match === 'one' && duration ? duration * 60_000 : null;
// Spectators cost a connection each, so a room takes this many at most.
export const spectatorLimit = 20;

export const chatMaxLength = 120;
// A room keeps this many messages, the latest ones, for as long as it lives.
export const chatLimit = 200;

const rev = v.pipe(v.number(), v.integer(), v.minValue(0));

// Not strict: a match saved by an older version, or a page still open from before an update, may
// carry a rule that is gone.
export const rulesSchema: v.GenericSchema<Rules> = v.object({
  game: v.picklist(['siji', 'ngitung', 'nolak', 'sijido', 'juragan']),
  match: v.picklist(['one', 'bestOf3', 'points']),
  pointsTarget: v.picklist([200, 500, 1000]),
  handSize: v.picklist([5, 7, 10]),
  stack: v.boolean(),
  wild4OnDraw2: v.boolean(),
  challenge: v.boolean(),
  drawUntil: v.boolean(),
  teams: v.boolean(),
  punishment: v.boolean(),
  dare: v.picklist(['off', 'together', 'remote']),
  juryTime: v.picklist([30, 60, 120, 180]),
  board: v.picklist(['near', 'middle', 'far']),
  adult: v.boolean(),
  callPenalty: v.picklist([2, 4]),
  sevenZero: v.boolean(),
  timer: v.picklist([0, 20, 30]),
  duration: v.picklist([0, 5, 10, 15]),
});

// For rules read back from browser storage, which can hold anything.
export const isRules = (value: unknown): value is Rules => v.is(rulesSchema, value);

const seat = v.picklist([0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const);

export const seatCounts = [2, 3, 4, 5, 6, 7, 8, 9, 10] as const satisfies readonly number[];
export const createRoomSchema = v.pipe(
  v.strictObject({ rules: rulesSchema, seats: v.picklist(seatCounts) }),
  v.check(({ rules, seats }) => seats <= seatLimit(rules)),
);
export type CreateRoomRequest = v.InferOutput<typeof createRoomSchema>;
export type CreateRoomResponse = { code: string };

// GET /api/host/rooms on the Siji Host app: the rooms on the phone, for its own screen only.
export const hostRoomsPath = '/api/host/rooms';
export type RoomStatus = 'waiting' | 'playing' | 'paused' | 'over';
export type RoomSummary = {
  code: string;
  status: RoomStatus;
  seats: number;
  players: { name: string; seat: Seat; online: boolean }[];
  spectators: number;
};

const wholeBetween = (least: number, most: number) =>
  v.pipe(v.number(), v.integer(), v.minValue(least), v.maxValue(most));

// Siji Juragan: the number of a property.
const property = wholeBetween(0, properties.length - 1);
const cardId = v.pipe(v.string(), v.maxLength(16));
// Which punishment or challenge; the engine rejects one that is not there.
const index = v.pipe(v.number(), v.integer(), v.minValue(0));

// Sent by someone who confirmed they are 18 or older; a room for adults takes nobody without it.
const adult = v.optional(v.literal(true));

export const clientMessageSchema = v.variant('type', [
  v.strictObject({
    type: v.literal('join'),
    token: v.optional(v.pipe(v.string(), v.regex(/^[0-9a-f]{32}$/))),
    name: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(nameMaxLength)),
    adult,
  }),
  // Watch without a seat. A spectator can only leave after this.
  v.strictObject({ type: v.literal('watch'), adult }),
  v.strictObject({
    type: v.literal('play'),
    cardId,
    color: v.optional(v.picklist(colors)),
    target: v.optional(seat),
    rev,
  }),
  v.strictObject({ type: v.picklist(['draw', 'keep', 'accept', 'challenge', 'endTurn']), rev }),
  // Siji Ngitung: one or two cards from the hand on a card of the shelf.
  v.strictObject({
    type: v.literal('match'),
    targetId: cardId,
    cardIds: v.pipe(v.array(cardId), v.minLength(1), v.maxLength(2)),
    rev,
  }),
  // Siji Nolak: the card names the plate. `force` is its "Siji!".
  v.strictObject({ type: v.picklist(['take', 'refuse']), cardId, rev }),
  v.strictObject({ type: v.literal('force'), rev }),
  // Siji-do. `makeOne` is its "Siji!".
  v.strictObject({ type: v.literal('roll'), rev }),
  v.strictObject({ type: v.literal('makeOne'), rev }),
  v.strictObject({ type: v.literal('move'), pawn: wholeBetween(0, 3), rev }),
  // Siji Juragan, with `roll` and `endTurn`. None of these names an amount of coins.
  v.strictObject({ type: v.picklist(['buy', 'pass']), rev }),
  v.strictObject({ type: v.literal('payRent'), siji: v.boolean(), rev }),
  v.strictObject({ type: v.picklist(['build', 'pawn', 'redeem']), property, rev }),
  v.strictObject({ type: v.picklist(['borrow', 'repay']), rev }),
  v.strictObject({ type: v.literal('offerSwap'), give: property, take: property, rev }),
  v.strictObject({ type: v.literal('answerSwap'), accept: v.boolean(), rev }),
  v.strictObject({ type: v.picklist(['call', 'catch']) }),
  v.strictObject({ type: v.literal('answerDare'), brave: v.boolean(), rev }),
  // No rev: another juror's vote may arrive just before this one. The challenge stands in for it.
  v.strictObject({ type: v.literal('vote'), success: v.boolean(), challenge: index }),
  v.strictObject({ type: v.picklist(['dropCard', 'place']), cardId, rev }),
  // `end`: after a disconnected player's pause runs out, the players still here go on without them.
  // `start`: the first seated player starts a room of three seats or more.
  v.strictObject({ type: v.picklist(['next', 'leave', 'end', 'start']) }),
  // The host closes the room for everyone, at any time.
  v.strictObject({ type: v.literal('close') }),
  // The host changes the rules of the next match, in the lobby or after a match.
  v.strictObject({ type: v.literal('rules'), rules: rulesSchema }),
  // The host lets bots take the empty seats of the next match, this good; null for no bots.
  v.strictObject({ type: v.literal('bots'), level: v.nullable(v.picklist(levels)) }),
  // After the match: the punished player, or their team, takes a card and may swap it once.
  v.strictObject({ type: v.literal('punish'), index, kind: v.picklist(['honest', 'brave']) }),
  v.strictObject({ type: v.literal('swapCard'), index }),
  // Rooms only. In a match with teams, only the sender's team gets it.
  v.strictObject({
    type: v.literal('chat'),
    text: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(chatMaxLength)),
  }),
  // Single-device mode: the next player's cards open and the turn timer starts.
  v.strictObject({ type: v.literal('reveal') }),
]);
export type ClientMessage = v.InferOutput<typeof clientMessageSchema>;

export type ErrorCode =
  | EngineErrorCode
  | 'bad_message'
  | 'room_full'
  | 'room_not_found'
  | 'rate_limited'
  | 'spectators_full'
  | 'adult_room'
  | 'room_closed'
  | 'chat_too_fast';

// What a room sends with every view, to players and spectators alike.
type TableNews = {
  rev: number;
  events: GameEvent[];
  names: string[]; // one per seat; an empty name is an empty seat, or a bot that the client names
  // The seats bots play in, and how good they are. Without a level the next match has no bots.
  bots?: { seats: Seat[]; level?: Level };
  away?: Seat[]; // seated players in the match who are not connected
  deadline?: number; // epoch milliseconds: the turn timer, or the end of a pause
  matchEnds?: number; // epoch milliseconds: when the match time runs out, while it runs
  spectators?: number; // people watching, when there are any
  host?: Seat; // rooms only: the seated player who starts matches and sets the rules
};

export type ChatMessage = {
  id: number; // counts up within a room
  seat: Seat;
  name: string; // when it was sent; the player may have left since
  text: string;
  team: boolean; // only the sender's team got it
};

// A client asks now and then whether the room still hears it. Exact texts, so that Cloudflare can
// answer without waking the room.
export const pingText = '{"type":"ping"}';
export const pongText = '{"type":"pong"}';

// Sent by the trusted server, so only typed, not validated.
export type ServerMessage =
  | { type: 'welcome'; token: string; seat: Seat }
  | (TableNews & {
      type: 'state';
      view: PlayerView;
      covered?: boolean; // the device must be handed over first; a reveal message opens the cards
    })
  | (TableNews & { type: 'spectate'; view: SpectatorView })
  // Everything the player may read right after joining, even if nothing yet; then what is new.
  | { type: 'chat'; messages: ChatMessage[] }
  | { type: 'pong' }
  | { type: 'error'; code: ErrorCode };
