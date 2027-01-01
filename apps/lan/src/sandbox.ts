// The entry of the room host bundle for the Android app's hidden WebView. It needs no timers,
// network or `crypto`, so it runs in any bare JavaScript engine. The app calls
// `sijiHost.dispatch(event)` with an event object and gets the result back as JSON text.
// `random` carries fresh random bytes (0–255) from the app, so the formats of room codes, seeds
// and tokens stay here: 64 bytes for `create`, 32 for `receive`, 16 for `alarm`.
import { randomCode, tokenFrom, type RoomRecord } from '@siji/room/rules';
import { createRoomHost, type ConnectionId } from './host';

export type HostEvent =
  | { type: 'create'; body: string; random: number[]; now: number }
  | { type: 'open'; connection: ConnectionId; code: string }
  | { type: 'receive'; connection: ConnectionId; text: string; random: number[]; now: number }
  | { type: 'close'; connection: ConnectionId; now: number }
  | { type: 'alarm'; room: string; random: number[]; now: number }
  | { type: 'restore'; rooms: Record<string, RoomRecord> }
  | { type: 'rooms' };

const host = createRoomHost();

function reader(bytes: number[]) {
  let next = 0;
  return () => {
    const byte = bytes[next++];
    if (byte === undefined) throw new Error('Not enough random bytes');
    return byte;
  };
}

// Four uint32 words, for the generator of a room.
const words = (nextByte: () => number) =>
  Array.from({ length: 4 }, () => [0, 0, 0, 0].reduce((word) => word * 256 + nextByte(), 0));

function create(body: string, random: number[], now: number) {
  const nextByte = reader(random);
  const seed = words(nextByte);
  let code = randomCode(nextByte);
  while (host.has(code)) code = randomCode(nextByte);
  const created = host.create(body, { code, seed, now });
  return created.ok ? { ok: true, code, commands: created.commands } : created;
}

function run(event: HostEvent) {
  switch (event.type) {
    case 'create':
      return create(event.body, event.random, event.now);
    case 'open':
      return host.open(event.connection, event.code);
    case 'receive': {
      const nextByte = reader(event.random);
      return host.receive(event.connection, event.text, {
        now: event.now,
        token: tokenFrom(Array.from({ length: 16 }, nextByte)),
        fresh: words(nextByte),
      });
    }
    case 'close':
      return host.close(event.connection, event.now);
    case 'alarm':
      return host.alarm(event.room, event.now, words(reader(event.random)));
    case 'restore':
      return Object.entries(event.rooms).flatMap(([code, record]) => host.restore(code, record));
    case 'rooms':
      return host.rooms();
  }
}

(globalThis as { sijiHost?: unknown }).sijiHost = {
  dispatch: (event: HostEvent) => JSON.stringify(run(event)),
};
