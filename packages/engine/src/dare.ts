import { isCounting } from './counting';
import { isRacing } from './racing';
import { isRefusing } from './refusing';
import { randomInt } from './rng';
import { isTrading } from './trading';
import type { GameState, Judge, Rules, Seat } from './types';

// How many challenges there are. The app holds their text, in this order: the first ones can be
// done in words, so they also work in the chat, for players who are not in one place.
export const dareChallenges = 40;
export const remoteDareChallenges = 20;
// After those come the ones for two players, against each other. Again, the first ones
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
  const playing = countPlaying(s);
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

// How many people a dare takes: who dares, who is dared, and who judges.
export const darePeople = 3;

const countPlaying = (s: { out: boolean[] }) => s.out.filter((out) => !out).length;

// Whether two players are left in a match with dares, without anyone to judge them.
export const lacksJudge = (s: GameState) =>
  hasDares(s.rules) && countPlaying(s) < darePeople && !s.judge;

// Whether someone without a side would see a dare now.
export const canDare = (s: GameState) =>
  hasDares(s.rules) && (countPlaying(s) >= darePeople || s.judge?.away === false);

type Dared = { out: boolean[]; turn: Seat; dare: { from: Seat } | null; judge: Judge | null };

// Everyone still playing except the player who dares and the one who is dared. With only those
// two left it is the judge, if there is one.
export function jury({ out, turn, dare, judge }: Dared): Seat[] {
  const players = out.flatMap((isOut, seat) => (isOut ? [] : [seat as Seat]));
  const neutral = players.filter((seat) => seat !== turn && seat !== dare?.from);
  if (neutral.length > 0) return neutral;
  return judge ? [judge.seat] : [];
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
