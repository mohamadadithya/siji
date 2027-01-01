import { failedCards, refusedCards, type GameEvent, type Seat } from '@siji/engine';
import { cardLabel } from '../cards/fromEngine';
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
  const plate = plateText(events, seat, nameOf);
  if (plate) return plate;
  const race = raceText(events, seat, nameOf);
  if (race) return race;
  const swapped = find('swapped');
  if (swapped) return swapText(swapped.seats, seat, nameOf);
  const matched = find('matched');
  const drewByMatch = events.some(
    (event) => event.type === 'drew' && event.seat === seat && event.count > 0,
  );
  if (matched && matched.seat !== seat && drewByMatch) {
    return text.sameColorYou(nameOf(matched.seat));
  }
  const dared = dareText(events, seat, nameOf);
  if (dared) return dared;
  const challenged = find('challenged');
  if (challenged) return challenged.bluff ? text.bluff : text.noBluff;
  if (find('reshuffled')) return text.reshuffled;
  const called = find('called');
  if (called && called.seat !== seat) return text.called(nameOf(called.seat));
  const kept = find('kept');
  if (kept && kept.seat !== seat) return text.kept(nameOf(kept.seat));
  const drew = find('drew');
  if (drew && drew.seat !== seat) return text.drew(nameOf(drew.seat), drew.count);
  if (matched && matched.seat !== seat) {
    return text.matched(nameOf(matched.seat), matched.cards.length);
  }
  const placed = find('placed');
  if (placed && placed.seat !== seat) return text.placed(nameOf(placed.seat));
  return null;
}

// What someone else did with the plates of Siji Nolak.
function plateText(events: GameEvent[], seat: Seat, nameOf: (seat: Seat) => string): string | null {
  for (const event of events) {
    if (event.type === 'forced' && event.from !== seat) {
      if (event.seat === seat) return text.forcedYou(nameOf(event.from));
      return text.forced(nameOf(event.from), nameOf(event.seat));
    }
    if (event.type === 'took' && event.seat !== seat) {
      return text.took(nameOf(event.seat), cardLabel(event.card), event.tea);
    }
    if (event.type === 'refused' && event.seat !== seat) {
      return text.refusedPlate(nameOf(event.seat), cardLabel(event.card));
    }
  }
  return null;
}

// What happened on the board of Siji-do. A kick outranks a pawn that gets home, and both outrank
// the roll they came from.
function raceText(events: GameEvent[], seat: Seat, nameOf: (seat: Seat) => string): string | null {
  const kicked = events.filter((event) => event.type === 'kicked');
  const mine = kicked.find((event) => event.seat === seat);
  if (mine) return text.kickedYou(nameOf(mine.from));
  const [other] = kicked;
  if (other) return text.kicked(nameOf(other.from), nameOf(other.seat));
  for (const event of events.toReversed()) {
    if (event.type === 'rolled' && event.third) {
      return event.seat === seat ? text.thirdSixYou : text.thirdSix(nameOf(event.seat));
    }
    if (event.type === 'rolled' && event.stuck) {
      return event.seat === seat
        ? text.stuckYou(event.die)
        : text.stuck(nameOf(event.seat), event.die);
    }
    if (!('seat' in event) || event.seat === seat) continue;
    if (event.type === 'moved' && event.home) return text.pawnHome(nameOf(event.seat));
    if (event.type === 'madeOne') return text.madeOne(nameOf(event.seat), event.die);
    if (event.type === 'rolled') return text.rolled(nameOf(event.seat), event.die);
  }
  return null;
}

// How a dare ended, over the cards it cost.
function dareText(events: GameEvent[], seat: Seat, nameOf: (seat: Seat) => string): string | null {
  for (const event of events) {
    if (event.type === 'dareAnswered' && !event.brave && event.seat !== seat) {
      return text.refused(nameOf(event.seat), refusedCards);
    }
    if (event.type === 'droppedCard' && event.seat !== seat)
      return text.dropped(nameOf(event.seat));
    if (event.type !== 'judged') continue;
    const mine = event.seat === seat;
    if (event.success) return mine ? text.succeededYou : text.succeeded(nameOf(event.seat));
    return mine ? text.failedYou(failedCards) : text.failed(nameOf(event.seat), failedCards);
  }
  return null;
}

// Two players: "your hands swapped". More: who swapped, or that every hand moved on.
function swapText(seats: Seat[], seat: Seat, nameOf: (seat: Seat) => string): string {
  const [first, second] = seats;
  if (seats.length > 2) return text.passedAlong;
  if (first === undefined || second === undefined || seats.includes(seat)) return text.swapped;
  return text.swappedBetween(nameOf(first), nameOf(second));
}
