import { strings } from '../strings';
import { roomPath } from './routes';

export const roomLink = (code: string) => `${location.origin}${roomPath(code)}`;

// The phone's share sheet when there is one, otherwise the clipboard. True when copied.
export async function shareRoom(code: string): Promise<boolean> {
  const link = roomLink(code);
  if (navigator.share) {
    await navigator
      .share({ title: strings.lobby.shareTitle, text: strings.lobby.shareText(code), url: link })
      .catch(() => undefined); // closing the share sheet is not an error
    return false;
  }
  // A plain http:// page (the offline LAN mode) has neither; the QR and code are on screen.
  if (!navigator.clipboard) return false;
  await navigator.clipboard.writeText(link);
  return true;
}
