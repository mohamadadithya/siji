import type { ClientMessage, ServerMessage } from '@siji/protocol';

// The UI's only door to the game. The UI never knows which adapter is behind it.
export interface Transport {
  send(message: ClientMessage): void;
  subscribe(listener: (message: ServerMessage) => void): () => void;
  close(): void;
}
