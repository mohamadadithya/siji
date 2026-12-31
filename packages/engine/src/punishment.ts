import { rankingOf } from './ranking';
import { randomInt } from './rng';
import { sameTeam } from './teams';
import type { GameState, Punishment, PunishmentKind, Seat } from './types';

// How many cards there are of each kind. The app holds their text, in this order.
export const punishmentCards = 30;

export const punishmentOf = (seats: Seat[]): Punishment => ({
  seats,
  kind: null,
  card: null,
  swapped: false,
});

// Once a match is over: the last place, each of them after a tie, or the losing team together.
// Players who were out before the end are spared, as they may be gone.
export function punishmentsFor(state: GameState, winner: Seat): Punishment[] {
  const losers = rankingOf({ ...state, winner }).filter(
    ({ seat }) => !state.out[seat] && !sameTeam(state, winner, seat),
  );
  if (losers.length === 0) return [];
  if (state.teams) return [punishmentOf(losers.map(({ seat }) => seat).sort((a, b) => a - b))];
  const last = Math.max(...losers.map(({ place }) => place));
  return losers.filter(({ place }) => place === last).map(({ seat }) => punishmentOf([seat]));
}

// The part of a finished match the punishments need. Both functions change it, and return false
// when the seat may not do this.
type Punished = { punishments: Punishment[] | null; rngState: number[] };

export function takePunishment(
  match: Punished,
  seat: Seat,
  index: number,
  kind: PunishmentKind,
): boolean {
  const punishment = match.punishments?.[index];
  if (!punishment?.seats.includes(seat) || punishment.kind) return false;
  punishment.card = drawPunishment(match, kind);
  punishment.kind = kind;
  return true;
}

export function swapPunishment(match: Punished, seat: Seat, index: number): boolean {
  const punishment = match.punishments?.[index];
  if (!punishment?.seats.includes(seat) || !punishment.kind || punishment.swapped) return false;
  punishment.card = drawPunishment(match, punishment.kind);
  punishment.swapped = true;
  return true;
}

// A random card of this kind that nobody at the table has now.
function drawPunishment(match: Punished, kind: PunishmentKind): number {
  const taken = (match.punishments ?? [])
    .filter((one) => one.kind === kind)
    .map(({ card }) => card);
  const free = Array.from({ length: punishmentCards }, (_, card) => card).filter(
    (card) => !taken.includes(card),
  );
  return free[randomInt(match.rngState, free.length)] ?? 0;
}
