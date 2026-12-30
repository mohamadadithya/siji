import { roomCodePattern } from '@siji/protocol';

// The pages that have an address of their own. A match has one too: its room (online), or the
// address of the match saved on this device.
export type Page = 'home' | 'howToPlay' | 'localSetup' | 'createRoom';
export type Route = { page: Page } | { room: string } | { localGame: true };

const paths: Record<Page, string> = {
  home: '/',
  howToPlay: '/cara-main',
  localSetup: '/satu-hp',
  createRoom: '/buat-room',
};

export const pathOf = (page: Page) => paths[page];
export const roomPath = (code: string) => `/room/${code}`;
export const localGamePath = '/satu-hp/main';
// The Siji Host app's own screen; main.ts shows it instead of the app.
export const hostPath = '/host';

export function routeOf(pathname: string): Route | null {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
  const room = /^\/room\/([^/]+)$/.exec(path)?.[1]?.toUpperCase();
  if (room !== undefined) return roomCodePattern.test(room) ? { room } : null;
  if (path === localGamePath) return { localGame: true };
  const page = (Object.keys(paths) as Page[]).find((name) => paths[name] === path);
  return page ? { page } : null;
}
