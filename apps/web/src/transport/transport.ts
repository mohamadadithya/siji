import type { ClientMessage, ServerMessage } from '@siji/protocol';

// What the UI hears: the server's messages, plus whether the connection to it is up, and whether
// it is so weak that answers take long.
export type TransportMessage =
  ServerMessage | { type: 'connection'; online: boolean; slow?: boolean };

// The UI's only door to the game. The UI never knows which adapter is behind it.
export interface Transport {
  send(message: ClientMessage): void;
  subscribe(listener: (message: TransportMessage) => void): () => void;
  close(): void;
}
