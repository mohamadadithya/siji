import { pingText, type ServerMessage } from '@siji/protocol';
import { PartySocket } from 'partysocket';
import { createHeartbeat } from './heartbeat';
import type { Transport, TransportMessage } from './transport';

// The usual 4 seconds to connect are too short for a weak network: it would start over forever.
const connectionTimeout = 10_000;

const tokenKey = (code: string) => `siji:token:${code}`;
const watchKey = (code: string) => `siji:watch:${code}`;

export function hasToken(code: string) {
  return localStorage.getItem(tokenKey(code)) !== null;
}

// Whether this device was watching the room, so a reload watches again.
export function isWatching(code: string) {
  return localStorage.getItem(watchKey(code)) !== null;
}

// Whether the player confirmed their age when they started watching.
export function isWatchingAsAdult(code: string) {
  return localStorage.getItem(watchKey(code)) === 'adult';
}

// Online room: the engine runs on the server. PartySocket reconnects by itself, and every new
// connection joins again with the stored token, which brings the player back to their seat.
// Without a name, the connection watches instead.
export function createOnlineTransport({
  code,
  name,
  adult = false,
}: {
  code: string;
  name: string | null;
  adult?: boolean; // the player confirmed they are 18 or older
}): Transport {
  if (name === null) localStorage.setItem(watchKey(code), adult ? 'adult' : '1');
  else localStorage.removeItem(watchKey(code));
  const age = adult ? { adult } : {};
  const listeners = new Set<(message: TransportMessage) => void>();
  const socket = new PartySocket({
    host: location.host,
    party: 'room',
    room: code,
    connectionTimeout,
  });

  function emit(message: TransportMessage) {
    for (const listener of listeners) listener(message);
  }

  // On a weak network a socket can open and then bring nothing, so only an answer counts.
  let answered = false;
  const heartbeat = createHeartbeat({
    ping: () => socket.send(pingText),
    onSlow: (slow) => emit({ type: 'connection', online: answered, slow }),
    onLost: () => socket.reconnect(),
  });

  socket.addEventListener('open', () => {
    heartbeat.start();
    if (name === null) return socket.send(JSON.stringify({ type: 'watch', ...age }));
    const token = localStorage.getItem(tokenKey(code));
    socket.send(JSON.stringify({ type: 'join', name, ...age, ...(token ? { token } : {}) }));
  });
  socket.addEventListener('close', () => {
    answered = false;
    heartbeat.stop();
    emit({ type: 'connection', online: false });
  });
  socket.addEventListener('message', (event: MessageEvent<string>) => {
    const message = JSON.parse(event.data) as ServerMessage;
    heartbeat.heard(message.type === 'pong');
    if (message.type === 'pong') return;
    if (!answered) {
      answered = true;
      emit({ type: 'connection', online: true });
    }
    if (message.type === 'welcome') localStorage.setItem(tokenKey(code), message.token);
    emit(message);
    if (message.type !== 'error') return;
    // The room is gone or taken: stop reconnecting. Too many tries: stop too, but keep the seat.
    const refused = [
      'room_full',
      'room_not_found',
      'room_closed',
      'spectators_full',
      'adult_room',
    ] as const;
    const isRefused = refused.some((refusal) => refusal === message.code);
    if (isRefused) {
      localStorage.removeItem(tokenKey(code));
      localStorage.removeItem(watchKey(code));
    }
    if (!isRefused && message.code !== 'rate_limited') return;
    // The refusal is the last word: the close that follows is not a lost connection.
    listeners.clear();
    heartbeat.stop();
    socket.close();
  });

  // A dead network can leave the socket looking open for a long time; reconnecting now shows it.
  const dropped = () => socket.reconnect();
  window.addEventListener('offline', dropped);

  return {
    // Moves made while offline are dropped, not queued: the state may have moved on meanwhile.
    send(message) {
      if (socket.readyState !== WebSocket.OPEN) return;
      socket.send(JSON.stringify(message));
      heartbeat.ask();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    close() {
      localStorage.removeItem(watchKey(code));
      window.removeEventListener('offline', dropped);
      listeners.clear();
      heartbeat.stop();
      socket.close();
    },
  };
}
