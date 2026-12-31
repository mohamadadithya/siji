import { expect, test } from 'vitest';
import { localGamePath, pathOf, roomPath, routeOf, watchPath } from './routes';

test('every page reads back from its own address', () => {
  for (const page of [
    'home',
    'howToPlay',
    'localSetup',
    'botSetup',
    'createRoom',
    'download',
  ] as const) {
    expect(routeOf(pathOf(page))).toEqual({ page });
  }
});

test('a room address gives the room code, in capitals', () => {
  expect(routeOf(roomPath('K7QFM'))).toEqual({ room: 'K7QFM' });
  expect(routeOf('/room/k7qfm')).toEqual({ room: 'K7QFM' });
  expect(routeOf(watchPath('K7QFM'))).toEqual({ room: 'K7QFM', watch: true });
});

test('a match on one device has its own address', () => {
  expect(routeOf(localGamePath)).toEqual({ localGame: true });
});

test('a trailing slash is ignored', () => {
  expect(routeOf('/cara-main/')).toEqual({ page: 'howToPlay' });
});

test('an unknown address or an invalid room code has no route', () => {
  expect(routeOf('/nope')).toBeNull();
  expect(routeOf('/room/ABC')).toBeNull();
  expect(routeOf('/room/K7QFM/extra')).toBeNull();
});
