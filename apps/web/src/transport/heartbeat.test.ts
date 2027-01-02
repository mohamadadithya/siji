import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createHeartbeat, lostAfter, pingEvery, slowAfter } from './heartbeat';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function started() {
  const ping = vi.fn();
  const onSlow = vi.fn();
  const onLost = vi.fn();
  const heartbeat = createHeartbeat({ ping, onSlow, onLost });
  heartbeat.start();
  return { heartbeat, ping, onSlow, onLost };
}

describe('the heartbeat', () => {
  test('asks at once and then now and then, and quick answers mean all is well', () => {
    const { heartbeat, ping, onSlow, onLost } = started();
    expect(ping).toHaveBeenCalledTimes(1);
    for (let count = 2; count < 6; count++) {
      vi.advanceTimersByTime(200);
      heartbeat.heard(true);
      vi.advanceTimersByTime(pingEvery);
      expect(ping).toHaveBeenCalledTimes(count);
    }
    expect(onSlow).not.toHaveBeenCalled();
    expect(onLost).not.toHaveBeenCalled();
  });

  test('a late answer means a weak connection, until one comes quickly again', () => {
    const { heartbeat, ping, onSlow, onLost } = started();
    vi.advanceTimersByTime(slowAfter + 1_000);
    expect(onSlow).toHaveBeenLastCalledWith(true);
    heartbeat.heard(true);
    expect(onSlow).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(500);
    expect(ping).toHaveBeenCalledTimes(2);
    heartbeat.heard(true);
    expect(onSlow).toHaveBeenLastCalledWith(false);
    expect(onLost).not.toHaveBeenCalled();
  });

  test('silence for long means the connection is lost, once', () => {
    const { ping, onSlow, onLost } = started();
    vi.advanceTimersByTime(lostAfter + 1_000);
    expect(onLost).toHaveBeenCalledTimes(1);
    expect(onSlow).toHaveBeenLastCalledWith(false);
    vi.advanceTimersByTime(60_000);
    expect(onLost).toHaveBeenCalledTimes(1);
    expect(ping).toHaveBeenCalledTimes(1);
  });

  test('other messages show that it is still there, but not that it is quick', () => {
    const { heartbeat, onSlow, onLost } = started();
    for (let count = 0; count < 5; count++) {
      vi.advanceTimersByTime(lostAfter - 1_000);
      heartbeat.heard(false);
    }
    expect(onLost).not.toHaveBeenCalled();
    expect(onSlow.mock.calls).toEqual([[true]]);
  });

  test('a move of the player asks right away, one question at a time', () => {
    const { heartbeat, ping } = started();
    heartbeat.ask();
    expect(ping).toHaveBeenCalledTimes(1);
    heartbeat.heard(true);
    heartbeat.ask();
    expect(ping).toHaveBeenCalledTimes(2);
  });

  test('time that passed while the phone was locked does not count', () => {
    const { ping, onSlow, onLost } = started();
    vi.setSystemTime(Date.now() + 60_000);
    vi.advanceTimersByTime(500);
    expect(onLost).not.toHaveBeenCalled();
    expect(onSlow).not.toHaveBeenCalled();
    expect(ping).toHaveBeenCalledTimes(2);
  });

  test('a stopped heartbeat is silent', () => {
    const { heartbeat, ping, onLost } = started();
    heartbeat.stop();
    heartbeat.ask();
    vi.advanceTimersByTime(60_000);
    expect(ping).toHaveBeenCalledTimes(1);
    expect(onLost).not.toHaveBeenCalled();
  });
});
