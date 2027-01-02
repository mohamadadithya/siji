import {
  cellCount,
  homeSteps,
  inCart,
  jailCell,
  type GameEvent,
  type Race,
  type Seat,
  type Surprise,
} from '@siji/engine';

// How the pawns of Siji-do get from one state of the board to the next: a cell at a time, and
// whoever is kicked out goes back once the other pawn has arrived.
export const stepTime = 170;
export const kickTime = 450;
export const tumbleTime = 700; // of the die

// `time`: how long it takes to get here from the frame before.
export type Frame = { race: Race; time: number; mover: { seat: Seat; pawn: number } | null };

const withSteps = (race: Race, seat: Seat, pawn: number, steps: number): Race => ({
  ...race,
  pawns: race.pawns.map((pawns, one) =>
    one === seat ? pawns.map((it, index) => (index === pawn ? { ...it, steps } : it)) : pawns,
  ),
});

export function framesOf(before: Race, after: Race): Frame[] {
  const jump: Frame[] = [{ race: after, time: 0, mover: null }];
  const frames: Frame[] = [];
  // Nobody goes back to the cart unless another pawn lands on them; otherwise this is a new round.
  const advanced = after.pawns.some((pawns, seat) =>
    pawns.some(({ steps }, pawn) => steps > (before.pawns[seat]?.[pawn]?.steps ?? steps)),
  );
  let race = before;
  let kicked = false;
  for (const [index, pawns] of after.pawns.entries()) {
    const seat = index as Seat;
    const old = before.pawns[seat] ?? [];
    if (old.length !== pawns.length) return jump;
    for (const [pawn, { steps }] of pawns.entries()) {
      const from = old[pawn]?.steps ?? inCart;
      if (steps < from) {
        if (steps !== inCart || !advanced) return jump;
        kicked = true;
      }
      for (let step = from + 1; step <= steps; step++) {
        race = withSteps(race, seat, pawn, step);
        frames.push({ race, time: stepTime, mover: { seat, pawn } });
      }
    }
  }
  return [...frames, { race: after, time: kicked ? kickTime : 0, mover: null }];
}

// What a frame sounds like. Kicking someone out is the only frame that takes time without a mover.
export function cueOf({ race, time, mover }: Frame): 'step' | 'home' | 'kick' | null {
  if (!mover) return time > 0 ? 'kick' : null;
  const steps = race.pawns[mover.seat]?.[mover.pawn]?.steps ?? inCart;
  return steps >= homeSteps(race) ? 'home' : 'step';
}

// Siji Juragan: what the market shows after a roll, one thing after another.
export const surpriseTime = 2_200; // to read the card
export const paydayTime = 1_200;
export const marketStepTime = 280; // slow enough to count the cells along
export const longestWalk = 12 * marketStepTime; // any roll at full pace; a card that sends you further goes faster
export type MarketFrame = { seat: Seat; time: number } & (
  | { kind: 'roll' }
  | { kind: 'step' | 'jail'; cell: number }
  | { kind: 'surprise'; card: Surprise }
  | { kind: 'payday'; amount: number; installment: number }
);

// What the bank keeps of the coins of the gate; that follows right behind them.
function installmentAfter(events: GameEvent[], index: number): number {
  const payments = events.slice(index + 1, index + 3);
  return payments.reduce((sum, event) => {
    const isPart = event.type === 'paid' && ['interest', 'repayment'].includes(event.reason);
    return isPart ? sum + event.amount : sum;
  }, 0);
}

export function marketFrames(events: GameEvent[]): MarketFrame[] {
  return events.flatMap((event, index): MarketFrame[] => {
    switch (event.type) {
      case 'rolledDice':
        return [{ kind: 'roll', seat: event.seat, time: tumbleTime }];
      case 'walked': {
        const steps = (event.to - event.from + cellCount) % cellCount;
        const time = Math.min(marketStepTime, longestWalk / steps);
        return Array.from({ length: steps }, (_, step) => ({
          kind: 'step',
          seat: event.seat,
          time,
          cell: (event.from + step + 1) % cellCount,
        }));
      }
      case 'surprised':
        return [{ kind: 'surprise', seat: event.seat, time: surpriseTime, card: event.card }];
      case 'paid': {
        const { to, amount, reason } = event;
        if (reason !== 'gate' || to === null) return [];
        const installment = installmentAfter(events, index);
        return [{ kind: 'payday', seat: to, time: paydayTime, amount, installment }];
      }
      case 'jailed':
        return [{ kind: 'jail', seat: event.seat, time: kickTime, cell: jailCell }];
      default:
        return [];
    }
  });
}

// How long the board is busy with these events.
export function walkTime(events: GameEvent[]): number {
  const times = events.map((event) => {
    if (event.type === 'moved') return (event.to - event.from) * stepTime;
    if (event.type === 'rolled' || event.type === 'madeOne') return tumbleTime;
    return 0;
  });
  const kick = events.some(({ type }) => type === 'kicked') ? kickTime : 0;
  const market = marketFrames(events).reduce((sum, { time }) => sum + time, 0);
  return times.reduce((sum, time) => sum + time, kick + market);
}
