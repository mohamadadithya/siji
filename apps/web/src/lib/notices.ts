import type { GameEvent, Seat } from '@siji/engine';
import { strings } from '../strings';

const text = strings.notices;

// One short line for what happened in an update that the table alone does not show.
// The most important event wins: a catch or challenge outranks the draw it causes.
export function noticeFor(events: GameEvent[], seat: Seat, opponentName: string): string | null {
  const find = <T extends GameEvent['type']>(type: T) =>
    events.find((event): event is Extract<GameEvent, { type: T }> => event.type === type);

  const caught = find('caught');
  if (caught) {
    const penalty = events.find((event) => event.type === 'drew' && event.seat === caught.seat);
    const count = penalty?.type === 'drew' ? penalty.count : 0;
    return caught.seat === seat ? text.caughtYou(count) : text.caught(opponentName, count);
  }
  if (find('swapped')) return text.swapped;
  const challenged = find('challenged');
  if (challenged) return challenged.bluff ? text.bluff : text.noBluff;
  if (find('reshuffled')) return text.reshuffled;
  const called = find('called');
  if (called && called.seat !== seat) return text.called(opponentName);
  const kept = find('kept');
  if (kept && kept.seat !== seat) return text.kept(opponentName);
  const drew = find('drew');
  if (drew && drew.seat !== seat) return text.drew(opponentName, drew.count);
  return null;
}
