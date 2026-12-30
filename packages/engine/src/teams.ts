import type { Seat } from './types';

// Two teams of the same size, two players or more each.
export const canTeamUp = (players: number) => players >= 4 && players % 2 === 0;

// Every other player around the table is on the same team; empty seats do not count.
export const teamsFor = (seats: number, players: Seat[]) =>
  Array.from({ length: seats }, (_, seat) => players.indexOf(seat as Seat) % 2);

// Without teams, everyone plays alone. Available from GameState and the views.
export const sameTeam = ({ teams }: { teams: number[] | null }, one: Seat, other: Seat) =>
  one === other || (!!teams && teams[one] === teams[other]);
