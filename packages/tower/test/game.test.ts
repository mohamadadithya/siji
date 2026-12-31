import { describe, expect, test } from 'vitest';
import {
  applyTower,
  createTowerGame,
  defaultTowerRules,
  fallsAt,
  maxGrabs,
  pullable,
  type Block,
  type PathPoint,
  type TowerAction,
  type TowerRules,
  type TowerState,
} from '../src/index';
import type { Seat } from '@siji/engine';

const calm: PathPoint[] = Array.from({ length: 21 }, (_, step) => [step * 100, step * 3.6, 0]);
const jerk: PathPoint[] = [
  [0, 0, 0],
  [20, 72, 40],
];
const halfway: PathPoint[] = calm.slice(0, 10);
const illegal = { ok: false, code: 'illegal_action' };

function start(players = 3, rules: Partial<TowerRules> = {}, seats?: Seat[]) {
  const game = createTowerGame({ ...defaultTowerRules, ...rules }, [1, 2, 3, 4], players);
  const all = game.out.map((_, seat) => seat as Seat);
  return act(game, 0, { type: 'start', seats: seats ?? all });
}

function run(state: TowerState, seat: Seat, action: TowerAction) {
  const result = applyTower(state, seat, action);
  if (!result.ok) throw new Error(`${action.type} was rejected: ${result.code}`);
  return result;
}
const act = (state: TowerState, seat: Seat, action: TowerAction) => run(state, seat, action).state;
const turn = (state: TowerState, action: TowerAction) => act(state, state.turn, action);

// Blocks of the turn's color that a calm pull takes out safely.
function safeBlocks(state: TowerState): Block[] {
  return pullable(state.levels, state.color).filter(
    ({ id }) => !fallsAt(state.levels.map((level) => level.filter((block) => block.id !== id))),
  );
}
const safeBlock = (state: TowerState) => safeBlocks(state)[0]?.id ?? -1;
const grabbed = (state = start()) => turn(state, { type: 'grab', blockId: safeBlock(state) });
const pulledOut = (state = start()) => turn(grabbed(state), { type: 'pull', path: calm });
const after = (seat: Seat, players = 3) => ((seat + 1) % players) as Seat;
const count = (state: TowerState) => state.levels.flat().length + (state.held ? 1 : 0);

describe('starting', () => {
  test('a match deals a tower, a random first player and a color', () => {
    const state = start();
    expect(state.phase).toBe('pull');
    expect(count(state)).toBe(48);
    expect(state.color).not.toBeNull();
    const firsts = new Set(
      Array.from({ length: 30 }, (_, seed) => {
        const game = createTowerGame(defaultTowerRules, [seed, 0, 0, 0], 3);
        return act(game, 0, { type: 'start', seats: [0, 1, 2] }).turn;
      }),
    );
    expect(firsts.size).toBe(3);
  });

  test('empty seats are out, and one player is not enough', () => {
    expect(start(4, {}, [0, 2]).out).toEqual([false, true, false, true]);
    const game = createTowerGame(defaultTowerRules, [1, 2, 3, 4], 3);
    expect(applyTower(game, 0, { type: 'start', seats: [1] })).toEqual(illegal);
    expect(applyTower(start(), 0, { type: 'start', seats: [0, 1] })).toEqual(illegal);
  });
});

describe('grabbing', () => {
  test('makes the grip known, and only the player on turn may do it', () => {
    const state = start();
    const blockId = safeBlock(state);
    const other = after(state.turn);
    expect(applyTower(state, other, { type: 'grab', blockId })).toEqual({
      ok: false,
      code: 'not_your_turn',
    });
    const next = turn(state, { type: 'grab', blockId });
    expect(next).toMatchObject({ grabbed: blockId, known: [blockId], turn: state.turn });
  });

  test('takes only a block of the drawn color, below the top', () => {
    const state = start();
    const wrongColor = pullable(state.levels).find((block) => block.color !== state.color);
    const top = state.levels.at(-1)?.[0];
    for (const block of [wrongColor, top]) {
      const action = { type: 'grab', blockId: block?.id ?? -1 } as const;
      expect(applyTower(state, state.turn, action)).toEqual(illegal);
      expect(applyTower({ ...state, color: null }, state.turn, action).ok).toBe(block !== top);
    }
  });

  test('stops at three blocks a turn, but may go back to one of them', () => {
    const blocks = safeBlocks(start()).map((block) => block.id);
    let state = start();
    for (const blockId of blocks.slice(0, maxGrabs)) state = turn(state, { type: 'grab', blockId });
    const fourth = { type: 'grab', blockId: blocks[maxGrabs] ?? -1 } as const;
    expect(applyTower(state, state.turn, fourth)).toEqual(illegal);
    expect(turn(state, { type: 'grab', blockId: blocks[0] ?? -1 }).grabbed).toBe(blocks[0]);
  });

  test('an old rev is rejected', () => {
    const state = start();
    const action = { type: 'grab', blockId: safeBlock(state), rev: state.rev - 1 } as const;
    expect(applyTower(state, state.turn, action)).toEqual({ ok: false, code: 'stale_rev' });
  });
});

describe('pulling and placing', () => {
  test('a calm pull takes the block out, and the same player places it', () => {
    const state = grabbed();
    const out = turn(state, { type: 'pull', path: calm });
    expect(out).toMatchObject({ phase: 'place', turn: state.turn, grabbed: null });
    expect(out.held?.id).toBe(state.grabbed);
    const placed = turn(out, { type: 'place', slot: 2 });
    expect(placed.levels.at(-1)?.map((block) => block.id)).toEqual([state.grabbed]);
    expect(placed).toMatchObject({
      phase: 'pull',
      held: null,
      turn: after(state.turn),
      touched: [],
    });
    expect(count(placed)).toBe(48);
  });

  test('needs a grabbed block, a free slot and the right phase', () => {
    const state = start();
    expect(applyTower(state, state.turn, { type: 'pull', path: calm })).toEqual(illegal);
    expect(applyTower(state, state.turn, { type: 'place', slot: 0 })).toEqual(illegal);
    const second = pulledOut(turn(pulledOut(), { type: 'place', slot: 0 }));
    expect(applyTower(second, second.turn, { type: 'place', slot: 0 })).toEqual(illegal);
    expect(applyTower(second, second.turn, { type: 'grab', blockId: 0 })).toEqual(illegal);
  });

  test('a block let go halfway slides back, and the turn goes on', () => {
    const state = grabbed();
    const next = turn(state, { type: 'pull', path: halfway });
    expect(next).toMatchObject({ phase: 'pull', turn: state.turn, grabbed: state.grabbed });
    expect(count(next)).toBe(48);
  });

  test('a path that no finger could make is rejected', () => {
    const state = grabbed();
    const paths: PathPoint[][] = [
      [],
      [[0, 0, 0]],
      [
        [0, 10, 0],
        [100, 72, 0],
      ],
      [
        [0, 0, 0],
        [100, 73, 0],
      ],
      [
        [0, 0, 0],
        [100, -1, 0],
      ],
      [
        [0, 0, 0],
        [200, 40, 0],
        [100, 72, 0],
      ],
      [
        [0, 0, 0],
        [Number.NaN, 72, 0],
      ],
      [
        [0, 0, 0],
        [100, 72, Infinity],
      ],
      Array.from({ length: 101 }, (_, step) => [step * 50, 0, 0]),
    ];
    for (const path of paths) {
      expect(applyTower(state, state.turn, { type: 'pull', path })).toEqual(illegal);
    }
  });
});

describe('the end of a match', () => {
  test('whoever makes the tower fall while pulling loses', () => {
    const state = grabbed(start(3, { punishment: true }));
    const { state: over, events } = run(state, state.turn, { type: 'pull', path: jerk });
    expect(over).toMatchObject({ phase: 'matchOver', ending: 'fell', loser: state.turn });
    expect(events.map((event) => event.type)).toEqual(['pulled', 'fell', 'matchOver']);
    expect(over.punishments).toEqual([
      { seats: [state.turn], kind: null, card: null, swapped: false },
    ]);
    expect(count(over)).toBe(48);
  });

  test('also when it falls while placing', () => {
    // From near the top, so the bottom level stays whole.
    const fresh = start();
    const blockId = safeBlocks(fresh).at(-1)?.id ?? -1;
    const state = turn(turn(fresh, { type: 'grab', blockId }), { type: 'pull', path: calm });
    // Everything above the bottom level hangs over its edge, 36 units out, by a hair's breadth.
    const above = state.levels.slice(1).flat();
    const center = above.reduce((sum, block) => sum + block.y, 0) / above.length;
    const levels = state.levels.map((level, index) =>
      index === 0 ? level : level.map((block) => ({ ...block, y: block.y + 35.9 - center })),
    );
    expect(fallsAt(levels)).toBeNull();
    const near = turn({ ...state, levels }, { type: 'place', slot: 0 });
    expect(near).toMatchObject({ phase: 'pull', loser: null });
    const far = turn({ ...state, levels }, { type: 'place', slot: 2 });
    expect(far).toMatchObject({ phase: 'matchOver', ending: 'fell', loser: state.turn });
    // Running out of time picks a slot the tower can take.
    expect(turn({ ...state, levels }, { type: 'timeout' }).phase).toBe('pull');
  });

  test('a tower with nothing safe left spares everyone', () => {
    const state = pulledOut(start(2, { punishment: true }));
    // Every level but the top one stands on its middle block.
    const bare = state.levels.map((level, index) =>
      index < state.levels.length - 1 ? level.filter((block) => block.slot === 1) : level,
    );
    const over = turn({ ...state, levels: bare }, { type: 'place', slot: 1 });
    expect(over).toMatchObject({ phase: 'matchOver', ending: 'spent', loser: null });
    expect(over.punishments).toEqual([]);
  });

  test('the loser goes first in the next match, with a new tower', () => {
    const over = turn(grabbed(), { type: 'pull', path: jerk });
    const next = act(over, 0, { type: 'start', seats: [0, 1, 2] });
    expect(next).toMatchObject({ turn: over.loser, loser: null, ending: null, held: null });
    expect(next.levels).toHaveLength(16);
    expect(next.known).toEqual([]);
  });

  test('the punished player takes a card, once', () => {
    const state = grabbed(start(3, { punishment: true }));
    const over = turn(state, { type: 'pull', path: jerk });
    const pick = { type: 'punish', index: 0, kind: 'brave' } as const;
    expect(applyTower(over, after(state.turn), pick)).toEqual(illegal);
    const picked = act(over, state.turn, pick);
    expect(picked.punishments?.[0]).toMatchObject({ kind: 'brave', swapped: false });
    const swapped = act(picked, state.turn, { type: 'swapCard', index: 0 });
    expect(swapped.punishments?.[0]?.card).not.toBe(picked.punishments?.[0]?.card);
    expect(applyTower(swapped, state.turn, { type: 'swapCard', index: 0 })).toEqual(illegal);
  });
});

describe('time and leaving', () => {
  test('a timeout while pulling passes the turn', () => {
    const state = grabbed();
    const next = turn(state, { type: 'timeout' });
    expect(next).toMatchObject({ phase: 'pull', turn: after(state.turn), grabbed: null });
    expect(next.timeouts[state.turn]).toBe(1);
  });

  test('a timeout while placing puts the block down', () => {
    const state = pulledOut();
    const next = turn(state, { type: 'timeout' });
    expect(next).toMatchObject({ phase: 'pull', turn: after(state.turn), held: null });
    expect(count(next)).toBe(48);
  });

  test('a decision clears the timeouts; the third in a row puts the player out', () => {
    const state = start();
    const twice = { ...state, timeouts: state.timeouts.map(() => 2) };
    expect(grabbed(twice).timeouts[state.turn]).toBe(0);
    const next = turn(twice, { type: 'timeout' });
    expect(next.out[state.turn]).toBe(true);
    expect(next.turn).toBe(after(state.turn));
  });

  test('a player who leaves with a block in hand puts it down first', () => {
    const state = pulledOut();
    const next = turn(state, { type: 'forfeit' });
    expect(next).toMatchObject({ phase: 'pull', held: null, turn: after(state.turn) });
    expect(next.out[state.turn]).toBe(true);
    expect(count(next)).toBe(48);
  });

  test('someone else leaving does not disturb the turn', () => {
    const state = grabbed();
    const next = act(state, after(state.turn), { type: 'forfeit' });
    expect(next).toMatchObject({ phase: 'pull', turn: state.turn, grabbed: state.grabbed });
  });

  test('with one player left the match is over, and who left loses', () => {
    const state = start(2);
    const over = turn(state, { type: 'forfeit' });
    expect(over).toMatchObject({ phase: 'matchOver', ending: 'left', loser: state.turn });
    expect(over.out).toEqual([false, false]);
  });

  test('a pause freezes the match, also when a player leaves during it', () => {
    const state = pulledOut();
    const paused = act(state, 0, { type: 'pause' });
    expect(applyTower(paused, state.turn, { type: 'place', slot: 0 })).toEqual(illegal);
    expect(act(paused, 0, { type: 'resume' })).toMatchObject({ phase: 'place', held: state.held });
    const left = act(paused, state.turn, { type: 'forfeit' });
    expect(left).toMatchObject({ phase: 'paused', pausedFrom: 'pull', held: null });
    expect(act(left, 0, { type: 'resume' }).turn).toBe(after(state.turn));
  });

  test('rules change between matches only', () => {
    const rules: TowerRules = { timer: 20, punishment: true };
    expect(applyTower(start(), 0, { type: 'setRules', rules })).toEqual(illegal);
    const lobby = createTowerGame(defaultTowerRules, [1, 2, 3, 4], 2);
    expect(act(lobby, 0, { type: 'setRules', rules }).rules).toEqual(rules);
  });
});
