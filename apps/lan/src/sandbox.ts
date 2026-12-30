// The entry of the room host bundle for a JavaScript sandbox without timers, network or
// `crypto`, such as Android's JavaScriptSandbox. The app calls `sijiHost.dispatch(event)` with
// an event object and gets the result back as JSON text.
import { createRoomHost, type ConnectionId } from './host';

export type HostEvent =
  | { type: 'has'; code: string }
  | { type: 'create'; body: string; code: string; seed: number[]; now: number }
  | { type: 'open'; connection: ConnectionId; code: string }
  | { type: 'receive'; connection: ConnectionId; text: string; now: number; token: string }
  | { type: 'close'; connection: ConnectionId; now: number }
  | { type: 'alarm'; room: string; now: number };

const host = createRoomHost();

function run(event: HostEvent) {
  switch (event.type) {
    case 'has':
      return host.has(event.code);
    case 'create':
      return host.create(event.body, event);
    case 'open':
      return host.open(event.connection, event.code);
    case 'receive':
      return host.receive(event.connection, event.text, event);
    case 'close':
      return host.close(event.connection, event.now);
    case 'alarm':
      return host.alarm(event.room, event.now);
  }
}

(globalThis as { sijiHost?: unknown }).sijiHost = {
  dispatch: (event: HostEvent) => JSON.stringify(run(event)),
};
