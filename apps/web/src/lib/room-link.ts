import { strings } from '../strings';
import { roomPath } from './routes';

export const roomLink = (code: string) => `${location.origin}${roomPath(code)}`;

// A plain http:// page (the offline LAN and Android host modes) has neither the share sheet nor
// the clipboard, so its share buttons are hidden; the QR and code are on screen.
export const canShareRoom = () => Boolean(navigator.share || navigator.clipboard);

// The phone's share sheet when there is one, otherwise the clipboard. True when copied.
export async function shareRoom(code: string): Promise<boolean> {
  const link = roomLink(code);
  if (navigator.share) {
    await navigator
      .share({ title: strings.lobby.shareTitle, text: strings.lobby.shareText(code), url: link })
      .catch(() => undefined); // closing the share sheet is not an error
    return false;
  }
  if (!navigator.clipboard) return false;
  await navigator.clipboard.writeText(link);
  return true;
}
