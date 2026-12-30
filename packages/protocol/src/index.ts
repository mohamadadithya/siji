import { colors } from '@siji/engine';
import type {
  ErrorCode as EngineErrorCode,
  GameEvent,
  PlayerView,
  Rules,
  Seat,
} from '@siji/engine';
import * as v from 'valibot';

// 31 letters and digits that do not look alike (no 0, O, 1, I, L): about 28.6 million codes.
export const roomCodeAlphabet = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const roomCodeLength = 5;
export const roomCodePattern = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{5}$/;
export const nameMaxLength = 12;

// Server timing rules, shared by the online room and the single-device adapter.
export const catchDelay = 1_000;
export const pauseLimit = 120_000;

const rev = v.pipe(v.number(), v.integer(), v.minValue(0));

export const rulesSchema: v.GenericSchema<Rules> = v.strictObject({
  match: v.picklist(['one', 'bestOf3', 'points']),
  pointsTarget: v.picklist([200, 500, 1000]),
  handSize: v.picklist([5, 7, 10]),
  stack: v.boolean(),
  wild4OnDraw2: v.boolean(),
  challenge: v.boolean(),
  drawUntil: v.boolean(),
  callPenalty: v.picklist([2, 4]),
  sevenZero: v.boolean(),
  timer: v.picklist([0, 20, 30]),
});

// For rules read back from browser storage, which can hold anything.
export const isRules = (value: unknown): value is Rules => v.is(rulesSchema, value);

export const createRoomSchema = v.strictObject({ rules: rulesSchema });
export type CreateRoomRequest = v.InferOutput<typeof createRoomSchema>;
export type CreateRoomResponse = { code: string };

export const clientMessageSchema = v.variant('type', [
  v.strictObject({
    type: v.literal('join'),
    token: v.optional(v.pipe(v.string(), v.regex(/^[0-9a-f]{32}$/))),
    name: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(nameMaxLength)),
  }),
  v.strictObject({
    type: v.literal('play'),
    cardId: v.pipe(v.string(), v.maxLength(16)),
    color: v.optional(v.picklist(colors)),
    rev,
  }),
  v.strictObject({ type: v.picklist(['draw', 'keep', 'accept', 'challenge']), rev }),
  v.strictObject({ type: v.picklist(['call', 'catch']) }),
  // `end`: after a disconnected opponent's pause runs out, the player still here ends the match.
  v.strictObject({ type: v.picklist(['next', 'leave', 'end']) }),
  // Single-device mode: the next player's cards open and the turn timer starts.
  v.strictObject({ type: v.literal('reveal') }),
]);
export type ClientMessage = v.InferOutput<typeof clientMessageSchema>;

export type ErrorCode =
  EngineErrorCode | 'bad_message' | 'room_full' | 'room_not_found' | 'rate_limited';

// Sent by the trusted server, so only typed, not validated.
export type ServerMessage =
  | { type: 'welcome'; token: string; seat: Seat }
  | {
      type: 'state';
      rev: number;
      view: PlayerView;
      events: GameEvent[];
      names: [string, string]; // an empty name is an empty seat
      deadline?: number; // epoch milliseconds: the turn timer, or the end of a pause
      covered?: boolean; // the device must be handed over first; a reveal message opens the cards
    }
  | { type: 'error'; code: ErrorCode };
