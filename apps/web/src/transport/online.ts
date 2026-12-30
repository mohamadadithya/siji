import type { ServerMessage } from '@siji/protocol';
import { PartySocket } from 'partysocket';
import type { Transport, TransportMessage } from './transport';

const tokenKey = (code: string) => `siji:token:${code}`;

export function hasToken(code: string) {
  return localStorage.getItem(tokenKey(code)) !== null;
}

// Online room: the engine runs on the server. PartySocket reconnects by itself, and every new
// connection joins again with the stored token, which brings the player back to their seat.
export function createOnlineTransport({ code, name }: { code: string; name: string }): Transport {
  const listeners = new Set<(message: TransportMessage) => void>();
  const socket = new PartySocket({ host: location.host, party: 'room', room: code });

  function emit(message: TransportMessage) {
    for (const listener of listeners) listener(message);
  }

  socket.addEventListener('open', () => {
    emit({ type: 'connection', online: true });
    const token = localStorage.getItem(tokenKey(code));
    socket.send(JSON.stringify({ type: 'join', name, ...(token ? { token } : {}) }));
  });
  socket.addEventListener('close', () => emit({ type: 'connection', online: false }));
  socket.addEventListener('message', (event: MessageEvent<string>) => {
    const message = JSON.parse(event.data) as ServerMessage;
    if (message.type === 'welcome') localStorage.setItem(tokenKey(code), message.token);
    // The room is gone or taken: stop reconnecting. Too many tries: stop too, but keep the seat.
    if (message.type === 'error' && message.code === 'rate_limited') socket.close();
    if (
      message.type === 'error' &&
      (message.code === 'room_full' || message.code === 'room_not_found')
    ) {
      localStorage.removeItem(tokenKey(code));
      socket.close();
    }
    emit(message);
  });

  // A dead network can leave the socket looking open for a long time; reconnecting now shows it.
  const dropped = () => socket.reconnect();
  window.addEventListener('offline', dropped);

  return {
    // Moves made while offline are dropped, not queued: the state may have moved on meanwhile.
    send(message) {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    close() {
      window.removeEventListener('offline', dropped);
      listeners.clear();
      socket.close();
    },
  };
}
