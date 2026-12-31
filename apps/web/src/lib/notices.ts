import type { GameEvent, Seat } from '@siji/engine';
import { strings } from '../strings';

const text = strings.notices;

// One short line for what happened in an update that the table alone does not show.
// The most important event wins: a catch or challenge outranks the draw it causes.
export function noticeFor(
  events: GameEvent[],
  seat: Seat,
  nameOf: (seat: Seat) => string,
  teammates: string[] = [],
): string | null {
  const find = <T extends GameEvent['type']>(type: T) =>
    events.find((event): event is Extract<GameEvent, { type: T }> => event.type === type);

  if (find('roundStarted') && teammates.length > 0) {
    return strings.teams.with(strings.joinNames(teammates));
  }
  if (find('tied')) return text.tied;
  if (find('timeUp')) return text.timeUp;
  const caught = find('caught');
  if (caught) {
    const penalty = events.find((event) => event.type === 'drew' && event.seat === caught.seat);
    const count = penalty?.type === 'drew' ? penalty.count : 0;
    return caught.seat === seat ? text.caughtYou(count) : text.caught(nameOf(caught.seat), count);
  }
  const removed = find('removed');
  if (removed) return text.removed(nameOf(removed.seat));
  const swapped = find('swapped');
  if (swapped) return swapText(swapped.seats, seat, nameOf);
  const challenged = find('challenged');
  if (challenged) return challenged.bluff ? text.bluff : text.noBluff;
  if (find('reshuffled')) return text.reshuffled;
  const called = find('called');
  if (called && called.seat !== seat) return text.called(nameOf(called.seat));
  const kept = find('kept');
  if (kept && kept.seat !== seat) return text.kept(nameOf(kept.seat));
  const drew = find('drew');
  if (drew && drew.seat !== seat) return text.drew(nameOf(drew.seat), drew.count);
  return null;
}

// Two players: "your hands swapped". More: who swapped, or that every hand moved on.
function swapText(seats: Seat[], seat: Seat, nameOf: (seat: Seat) => string): string {
  const [first, second] = seats;
  if (seats.length > 2) return text.passedAlong;
  if (first === undefined || second === undefined || seats.includes(seat)) return text.swapped;
  return text.swappedBetween(nameOf(first), nameOf(second));
}
