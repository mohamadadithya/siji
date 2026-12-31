import { randomInt, type Seat } from '@siji/engine';
import { expect, test } from 'vitest';
import {
  applyTower,
  createTowerGame,
  freeSlots,
  pullable,
  towerViewFor,
  type PathPoint,
  type TowerAction,
  type TowerState,
} from '../src/index';

// Plays one move of a player who is mostly careful, sometimes rough, late or gone.
function nextAction(state: TowerState, random: (n: number) => number): TowerAction {
  const dice = random(100);
  if (dice === 0) return { type: 'forfeit' };
  if (dice < 5) return { type: 'timeout' };
  if (state.phase === 'place') {
    const free = freeSlots(state.levels);
    return { type: 'place', slot: free[random(free.length)] ?? 0 };
  }
  if (state.grabbed !== null) return { type: 'pull', path: randomPath(random) };
  const choices = pullable(state.levels, state.color);
  return { type: 'grab', blockId: choices[random(choices.length)]?.id ?? -1 };
}

function randomPath(random: (n: number) => number): PathPoint[] {
  const steps = 8 + random(12);
  const pace = 60 + random(80);
  const end = random(10) === 0 ? 40 : 72;
  const side = random(6) - 3;
  return Array.from({ length: steps + 1 }, (_, step) => [
    step * pace,
    (end * step) / steps,
    (side * step) / steps,
  ]);
}

function expectNoSecrets(state: TowerState) {
  for (const seat of [null, ...state.out.map((_, index) => index as Seat)]) {
    const view = towerViewFor(state, seat);
    if ('rngState' in view || 'known' in view) throw new Error('a secret field leaked');
    for (const block of view.levels.flat()) {
      if (block.grip !== null && !state.known.includes(block.id)) {
        throw new Error(`The grip of block ${block.id} leaked`);
      }
    }
  }
}

test('500 random matches end with all 48 blocks, and views never leak secrets', () => {
  const endings = { fell: 0, spent: 0, left: 0 };
  for (let seed = 1; seed <= 500; seed++) {
    const rngState = [seed, 5, 6, 7];
    const random = (n: number) => randomInt(rngState, n);
    const players = 2 + (seed % 9);
    let state = createTowerGame({ timer: 20, punishment: true }, [seed, 1, 1, 1], players);
    let action: TowerAction = { type: 'start', seats: state.out.map((_, seat) => seat as Seat) };
    for (let moves = 0; state.phase !== 'matchOver'; moves++) {
      const result = applyTower(state, state.turn, action);
      if (!result.ok) throw new Error(`Seed ${seed}: ${action.type} gave ${result.code}`);
      state = result.state;
      const blocks = [...state.levels.flat(), ...(state.held ? [state.held] : [])];
      if (new Set(blocks.map(({ id }) => id)).size !== 48) throw new Error(`Seed ${seed}: blocks`);
      if (state.phase !== 'matchOver' && state.out[state.turn]) throw new Error('turn of nobody');
      if (moves > 1_000) throw new Error(`Seed ${seed} never ends`);
      expectNoSecrets(state);
      action = nextAction(state, random);
    }
    if (state.ending) endings[state.ending]++;
  }
  expect(endings.fell).toBeGreaterThan(100);
  expect(endings.fell + endings.spent + endings.left).toBe(500);
}, 120_000);
