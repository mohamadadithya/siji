import { isCounting } from './counting';
import { isRacing } from './racing';
import { isRefusing } from './refusing';
import { randomInt } from './rng';
import { isTrading } from './trading';
import type { GameState, Rules, Seat } from './types';

// How many challenges there are. The app holds their text, in this order: the first ones can be
// done in words, so they also work in the chat, for players who are not in one place.
export const dareChallenges = 40;
export const remoteDareChallenges = 20;
// After those come the ones for two players, who have no jury of others. Again, the first ones
// work in the chat.
export const duelChallenges = 20;
export const remoteDuelChallenges = 10;
// Last come the ones that take a crowd. It gets these on top of the regular ones.
export const crowdChallenges = 20;
export const remoteCrowdChallenges = 10;
export const crowdSize = 6;

export const refusedCards = 2;
export const failedCards = 4;

// The jury must not have a side to be on. The rule is absent from a room saved before it existed.
export const hasDares = (rules: Rules) =>
  (rules.dare ?? 'off') !== 'off' &&
  !rules.teams &&
  !isCounting(rules) &&
  !isRefusing(rules) &&
  !isRacing(rules) &&
  !isTrading(rules);

const range = (first: number, length: number) =>
  Array.from({ length }, (_, index) => first + index);

// The numbers of the challenges that suit how many are playing and where they are.
function challengesFor(s: GameState): number[] {
  const remote = s.rules.dare === 'remote';
  const playing = s.out.filter((out) => !out).length;
  if (playing === 2) return range(dareChallenges, remote ? remoteDuelChallenges : duelChallenges);
  const regular = range(0, remote ? remoteDareChallenges : dareChallenges);
  if (playing < crowdSize) return regular;
  const crowd = remote ? remoteCrowdChallenges : crowdChallenges;
  return [...regular, ...range(dareChallenges + duelChallenges, crowd)];
}

// A challenge this room has not had yet. Once all have been played they start over, without the
// last one, so none comes twice in a row.
export function drawChallenge(s: GameState): number {
  const all = challengesFor(s);
  if (all.every((challenge) => s.daresSeen.includes(challenge))) {
    s.daresSeen = s.daresSeen.slice(-1);
  }
  const free = all.filter((challenge) => !s.daresSeen.includes(challenge));
  const challenge = free[randomInt(s.rngState, free.length)] ?? 0;
  s.daresSeen = [...s.daresSeen, challenge];
  return challenge;
}

// Everyone still playing except the player who dares and the one who is dared. With only those
// two left, the player who dares judges.
export function jury(s: { out: boolean[]; turn: Seat; dare: { from: Seat } | null }): Seat[] {
  const others = s.out.flatMap((out, seat) => (out || seat === s.turn ? [] : [seat as Seat]));
  const neutral = others.filter((seat) => seat !== s.dare?.from);
  return neutral.length > 0 ? neutral : others;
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
