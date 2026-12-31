import {
  canMakeOne,
  cellOf,
  copyRace,
  homeSteps,
  inCart,
  isOnRing,
  isSafe,
  laneStart,
  leavesWith,
  moveInRace,
  raceMoves,
  ringLength,
  type Action,
  type PlayerView,
  type Race,
  type RaceMove,
  type Seat,
} from '@siji/engine';
import { best, pickOne, type Random } from './random';

const roll: Action = { type: 'roll' };
const move = (chosen: RaceMove | undefined): Action => ({
  type: 'move',
  pawn: chosen?.pawn ?? 0,
});

// Half of the time any pawn, otherwise a kick, or the pawn that is furthest.
export function easyRacingMove({ race, seat }: PlayerView, random: Random): Action {
  if (!race || race.die === null) return roll;
  const moves = raceMoves(race, seat);
  if (random() < 0.5) return move(pickOne(moves, random));
  return move(best(moves, ({ kicks, to }) => kicks.length * homeSteps(race) + to));
}

type Weights = {
  rivals: number; // how much the progress of the others counts against this player
  danger: number; // the steps this player could lose before the next turn
  attack: number; // the steps the others could lose in this player's next turn
  shout: number; // a "Siji!" kept
  waiting: number; // a pawn in the cart, in steps
  home: number; // a pawn at home, on top of its steps
};
// Found by simulation, see docs/rencana-fitur.md.
const againstOne: Weights = {
  rivals: 0.56,
  danger: 0.9,
  attack: 0.25,
  shout: 3,
  waiting: 15,
  home: 3,
};
const againstMore: Weights = {
  rivals: 0.5,
  danger: 0.8,
  attack: 0.2,
  shout: 3,
  waiting: 15,
  home: 3,
};

const extraRoll = 4; // in steps, about what a roll is worth

// Tries every pawn, also with "Siji!", and takes what leaves the best race behind.
export function hardRacingMove({ race, seat }: PlayerView): Action {
  if (!race || race.die === null) return roll;
  const plans = plansFor(race, seat);
  if (canMakeOne(race, seat)) {
    const changed = copyRace(race);
    changed.die = 1;
    changed.shouts[seat] = false;
    const first: Action = { type: 'makeOne' };
    plans.push(...plansFor(changed, seat).map(({ end }) => ({ first, end })));
  }
  const racers = race.seats.filter((one) => (race.pawns[one] ?? []).length > 0);
  const weights = racers.length === 2 ? againstOne : againstMore;
  // "Siji!" on a 6 gives up the roll after it.
  const again = race.die === leavesWith ? extraRoll : 0;
  const value = ({ first, end }: Plan) =>
    valueOf(end, racers, seat, weights) + (first.type === 'move' ? again : 0);
  return best(plans, value)?.first ?? roll;
}

// `end`: the race after the move.
type Plan = { first: Action; end: Race };

const plansFor = (race: Race, seat: Seat): Plan[] =>
  raceMoves(race, seat).map((one) => {
    const end = copyRace(race);
    moveInRace(end, seat, one);
    return { first: move(one), end };
  });

function valueOf(race: Race, racers: Seat[], me: Seat, weights: Weights): number {
  const rivals = racers.filter((seat) => seat !== me);
  let value = (race.shouts[me] ? weights.shout : 0) + progress(race, me, weights);
  value -= weights.danger * expectedLoss(race, me, rivals);
  for (const rival of rivals) {
    value -= weights.rivals * progress(race, rival, weights);
    value += weights.attack * expectedLoss(race, rival, [me]);
  }
  return value;
}

const progress = (race: Race, seat: Seat, { waiting, home }: Weights) =>
  (race.pawns[seat] ?? []).reduce((sum, { steps }) => {
    if (steps === inCart) return sum - waiting;
    return sum + steps + (steps >= homeSteps(race) ? home : 0);
  }, 0);

// The steps a player loses on average when each of the hunters has a turn. The pawns of a hunter
// count as if each had a roll of its own, which is close enough to compare moves.
function expectedLoss(race: Race, seat: Seat, hunters: Seat[]): number {
  const cells = ringLength(race);
  const lane = laneStart(race);
  const packs = hunters.map((hunter) => ({
    pawns: race.pawns[hunter] ?? [],
    start: cellOf(race, hunter, 0),
    canShout: race.shouts[hunter] ?? false,
  }));
  return (race.pawns[seat] ?? []).reduce((sum, { steps, covered }) => {
    if (covered || !isOnRing(race, steps)) return sum;
    const cell = cellOf(race, seat, steps);
    if (isSafe(race, cell)) return sum;
    let escape = 1;
    for (const { pawns, start, canShout } of packs) {
      // How many steps this hunter has when it is on that cell.
      const target = (cell - start + cells) % cells;
      if (target >= lane) continue;
      for (const pawn of pawns) {
        // Out of the cart a pawn only gets to its start, where nobody is kicked.
        if (pawn.steps !== inCart) escape *= 1 - chanceToReach(target - pawn.steps, canShout);
      }
    }
    // A pawn sent back also has to leave its cart again.
    return sum + (1 - escape) * (steps + 3);
  }, 0);
}

// The chance that a pawn gets exactly this many cells ahead in one turn.
function chanceToReach(distance: number, canShout: boolean): number {
  if (distance < 1 || distance > 6) return 0;
  return distance === 1 && canShout ? 1 : 1 / 6;
}
