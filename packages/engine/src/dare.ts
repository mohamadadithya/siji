import { randomInt } from './rng';
import type { GameState, Rules, Seat } from './types';

// How many challenges there are. The app holds their text, in this order: the first ones can be
// done in words, so they also work in the chat, for players who are not in one place.
export const dareChallenges = 40;
export const remoteDareChallenges = 20;

export const refusedCards = 2;
export const failedCards = 4;

// The jury needs someone besides the two players in the dare, and no side to be on. The rule is
// absent from a room saved before it existed.
export const hasDares = (rules: Rules, players: number) =>
  (rules.dare ?? 'off') !== 'off' && !rules.teams && players >= 3;

// A challenge this room has not had yet. Once all have been played they start over, without the
// last one, so none comes twice in a row.
export function drawChallenge(s: GameState): number {
  const count = s.rules.dare === 'remote' ? remoteDareChallenges : dareChallenges;
  const all = Array.from({ length: count }, (_, challenge) => challenge);
  if (all.every((challenge) => s.daresSeen.includes(challenge))) {
    s.daresSeen = s.daresSeen.slice(-1);
  }
  const free = all.filter((challenge) => !s.daresSeen.includes(challenge));
  const challenge = free[randomInt(s.rngState, free.length)] ?? 0;
  s.daresSeen = [...s.daresSeen, challenge];
  return challenge;
}

// Everyone still playing except the player who dares and the one who is dared.
export function jury(s: { out: boolean[]; turn: Seat; dare: { from: Seat } | null }): Seat[] {
  return s.out.flatMap((out, seat) =>
    out || seat === s.turn || seat === s.dare?.from ? [] : [seat as Seat],
  );
}

export type Verdict = { success: boolean; yes: number; no: number };

// The verdict as soon as it can no longer change, or `final`: with the votes cast so far. A tie
// favors the player who dared.
export function verdict(s: GameState, final: boolean): Verdict | null {
  const jurors = jury(s);
  const votes = jurors.map((seat) => s.dare?.votes[seat] ?? null);
  const yes = votes.filter((vote) => vote === true).length;
  const no = votes.filter((vote) => vote === false).length;
  if (yes * 2 >= jurors.length) return { success: true, yes, no };
  if (no * 2 > jurors.length) return { success: false, yes, no };
  return final ? { success: yes >= no, yes, no } : null;
}
