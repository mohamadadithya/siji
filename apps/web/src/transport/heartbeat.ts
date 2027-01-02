// Asks the room now and then whether it still answers. A weak network can leave a socket open
// for minutes while nothing gets through, and only the wait for an answer shows it.
export const pingEvery = 5_000;
// An answer that takes longer than this means a weak connection, and then we ask more often.
export const slowAfter = 2_000;
// Without any sign of the room for this long the connection is as good as gone.
export const lostAfter = 12_000;
const tickTime = 500;
// Timers stop while the phone is locked; the time that passed then says nothing.
const sleptAfter = 3_000;

export type Heartbeat = {
  start(): void; // the connection opened
  ask(): void; // the player did something, so the answer matters now
  heard(answer: boolean): void; // a message came in; `answer`: to our question
  stop(): void;
};

export function createHeartbeat({
  ping,
  onSlow,
  onLost,
}: {
  ping: () => void;
  onSlow: (slow: boolean) => void;
  onLost: () => void;
}): Heartbeat {
  let timer: ReturnType<typeof setInterval> | undefined;
  let askedAt = 0;
  let waiting = false;
  let heardAt = 0;
  let tickedAt = 0;
  let slow = false;

  function setSlow(value: boolean) {
    if (slow === value) return;
    slow = value;
    onSlow(value);
  }

  function ask() {
    if (timer === undefined || waiting) return;
    waiting = true;
    askedAt = Date.now();
    ping();
  }

  function tick() {
    const now = Date.now();
    const slept = now - tickedAt > sleptAfter;
    tickedAt = now;
    if (slept) {
      waiting = false;
      return ask();
    }
    if (!waiting) {
      if (now - askedAt >= (slow ? slowAfter : pingEvery)) ask();
      return;
    }
    if (now - askedAt > slowAfter) setSlow(true);
    if (now - Math.max(askedAt, heardAt) <= lostAfter) return;
    stop();
    onLost();
  }

  function stop() {
    clearInterval(timer);
    timer = undefined;
    waiting = false;
    setSlow(false);
  }

  return {
    start() {
      stop();
      tickedAt = Date.now();
      timer = setInterval(tick, tickTime);
      ask();
    },
    ask,
    heard(answer) {
      heardAt = Date.now();
      if (!answer || !waiting) return;
      waiting = false;
      setSlow(heardAt - askedAt > slowAfter);
    },
    stop,
  };
}
