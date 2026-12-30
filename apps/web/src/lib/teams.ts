import { sameTeam, type Seat } from '@siji/engine';

type Teams = { teams: number[] | null };

// The names on a player's team, their own first. Someone who left the room has no name.
export function teamNames(view: Teams, seat: Seat, names: string[]): string[] {
  const count = names.length;
  return names
    .map((_, offset) => ((seat + offset) % count) as Seat)
    .filter((other) => sameTeam(view, seat, other))
    .map((other) => names[other] ?? '')
    .filter(Boolean);
}

export const teammates = (view: Teams, seat: Seat, names: string[]) =>
  view.teams ? teamNames(view, seat, names).slice(1) : [];
