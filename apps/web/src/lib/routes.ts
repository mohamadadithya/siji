import { roomCodePattern } from '@siji/protocol';

// The pages that have an address of their own. A match has one too: its room (online), or the
// address of the match saved on this device.
export type Page = 'home' | 'howToPlay' | 'localSetup' | 'botSetup' | 'createRoom' | 'download';
export type Route = { page: Page } | { room: string; watch?: true } | { localGame: true };

const paths: Record<Page, string> = {
  home: '/',
  howToPlay: '/cara-main',
  localSetup: '/satu-hp',
  botSetup: '/lawan-bot',
  createRoom: '/buat-room',
  download: '/unduh',
};

export const pathOf = (page: Page) => paths[page];
export const roomPath = (code: string) => `/room/${code}`;
// Opens the room as a spectator, as the Siji Host screen does for a running match.
export const watchPath = (code: string) => `${roomPath(code)}/tonton`;
export const localGamePath = '/satu-hp/main';
// The Siji Host app's own screen; main.ts shows it instead of the app.
export const hostPath = '/host';

export function routeOf(pathname: string): Route | null {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
  const [, code, watch] = /^\/room\/([^/]+)(\/tonton)?$/.exec(path) ?? [];
  const room = code?.toUpperCase();
  if (room !== undefined && !roomCodePattern.test(room)) return null;
  if (room !== undefined) return watch ? { room, watch: true } : { room };
  if (path === localGamePath) return { localGame: true };
  const page = (Object.keys(paths) as Page[]).find((name) => paths[name] === path);
  return page ? { page } : null;
}
