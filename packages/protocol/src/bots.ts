import { callChance, catchChance, chooseMove, type Level } from '@siji/bot';
import { hasDares, inPlay, viewFor } from '@siji/engine';
import type { Action, GameEvent, GameState, Rules, Seat } from '@siji/engine';
import { walkTime } from './walk';

// How bots take their turns, shared by the online room and the single-device adapter.

// A bot takes this long to move, so its moves can be followed, and longer to notice that someone
// forgot "Siji!". A bot that forgot leaves the others time to catch it.
export const botTimes = {
  move: [800, 1_600],
  call: [600, 1_000],
  catch: [2_000, 4_000],
  forgotten: [3_000, 3_500],
} as const satisfies Record<string, readonly [number, number]>;

// Drawn cards land one after another, so each one after the first keeps the table open longer.
export const extraCardDelay = 120;
export const mostDrawn = (events: GameEvent[]) =>
  Math.max(1, ...events.map((event) => (event.type === 'drew' ? event.count : 0)));

// The cards of a new round are dealt in about this long.
const dealTime = 1_000;
// Siji Juragan tells what a roll did once the pawn has arrived; this is the time to read it.
const rollReading = 800;

// How long the cards or pawns of this change are still on their way.
function landing(events: GameEvent[]) {
  if (events.some((event) => event.type === 'roundStarted')) return dealTime;
  const reading = events.some((event) => event.type === 'rolledDice') ? rollReading : 0;
  return (mostDrawn(events) - 1) * extraCardDelay + walkTime(events) + reading;
}

// `wait`: milliseconds from the change before it.
export type BotPlan = { seat: Seat; type: 'move' | 'call' | 'catch'; wait: number };

// The next thing a bot does, planned anew after every change; `events` are what just happened.
export function planBot(
  state: GameState,
  bots: Seat[],
  level: Level,
  events: GameEvent[],
): BotPlan | null {
  if (!inPlay(state.phase)) return null;
  const plan = (type: BotPlan['type'], seat: Seat, time: keyof typeof botTimes): BotPlan => {
    const [least, most] = botTimes[time];
    const wait = landing(events) + least + Math.random() * (most - least);
    // Whole milliseconds, like the clock and the alarm of a room.
    return { seat, type, wait: Math.round(wait) };
  };
  const { catchable: late, turn } = state;
  const lateBot = late !== null && bots.includes(late);
  if (lateBot && Math.random() < callChance[level]) return plan('call', late, 'call');
  const catcher = bots.find((seat) => seat !== late && !state.out[seat]);
  if (late !== null && catcher !== undefined && Math.random() < catchChance[level]) {
    return plan('catch', catcher, 'catch');
  }
  if (!bots.includes(turn)) return null;
  return plan('move', turn, lateBot ? 'forgotten' : 'move');
}

// A bot gets what a person in its seat would see, never the state.
export function botAction(
  state: GameState,
  { seat, type }: Pick<BotPlan, 'seat' | 'type'>,
  level: Level,
): Action {
  return type === 'move' ? chooseMove(viewFor(state, seat), level, Math.random) : { type };
}

// Dares and punishments need people to do and judge them, and bots do not play in teams.
export const needsPeople = (rules: Rules) => rules.teams || rules.punishment || hasDares(rules);
