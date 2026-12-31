import { rankingOf } from './ranking';
import { randomInt } from './rng';
import { sameTeam } from './teams';
import type { GameState, Punishment, PunishmentKind, Seat } from './types';

// How many cards there are of each kind. The app holds their text, in this order.
export const punishmentCards = 30;
// The last ones are about picking or guessing one of several players, so two never get them.
export const groupPunishmentCards = 3;

// Once a match is over: the last place, each of them after a tie, or the losing team together.
// Players who were out before the end are spared, as they may be gone.
export function punishmentsFor(state: GameState, winner: Seat): Punishment[] {
  const punish = (seats: Seat[]): Punishment => ({ seats, kind: null, card: null, swapped: false });
  const losers = rankingOf({ ...state, winner }).filter(
    ({ seat }) => !state.out[seat] && !sameTeam(state, winner, seat),
  );
  if (losers.length === 0) return [];
  if (state.teams) return [punish(losers.map(({ seat }) => seat).sort((a, b) => a - b))];
  const last = Math.max(...losers.map(({ place }) => place));
  return losers.filter(({ place }) => place === last).map(({ seat }) => punish([seat]));
}

// A random card of this kind that nobody at the table has now.
export function drawPunishment(state: GameState, kind: PunishmentKind): number {
  const taken = (state.punishments ?? [])
    .filter((one) => one.kind === kind)
    .map(({ card }) => card);
  const two = state.out.filter((out) => !out).length === 2;
  const length = two ? punishmentCards - groupPunishmentCards : punishmentCards;
  const free = Array.from({ length }, (_, card) => card).filter((card) => !taken.includes(card));
  return free[randomInt(state.rngState, free.length)] ?? 0;
}
