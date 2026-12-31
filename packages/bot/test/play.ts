import { apply, createGame, viewFor, type GameState, type Rules, type Seat } from '@siji/engine';
import { callChance, catchChance, chooseMove, type Level } from '../src/index';

// mulberry32: the same seed gives the same match.
export function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function step(state: GameState, seat: Seat, action: Parameters<typeof apply>[2]): GameState {
  const result = apply(state, seat, action);
  if (result.ok) return result.state;
  throw new Error(`${result.code}: ${JSON.stringify(action)} in ${state.phase}`);
}

// One match with a bot in every seat; every move has to be legal.
export function playMatch(rules: Rules, bots: Level[], seed: number): GameState {
  const random = seeded(seed);
  const rngState = Array.from({ length: 4 }, () => Math.floor(random() * 2 ** 32));
  let state = step(createGame(rules, rngState, bots.length), 0, { type: 'nextRound' });
  for (let moves = 0; state.phase !== 'matchOver'; moves++) {
    if (moves > 30_000) throw new Error(`No end: ${JSON.stringify({ rules, bots, seed })}`);
    if (state.phase === 'roundOver') {
      state = step(state, 0, { type: 'nextRound' });
      continue;
    }
    const seat = state.catchable;
    if (seat !== null) {
      const others = bots.filter((_, other) => other !== seat);
      if (random() < callChance[bots[seat] ?? 'easy']) state = step(state, seat, { type: 'call' });
      else if (others.some((level) => random() < catchChance[level])) {
        state = step(state, seat === 0 ? 1 : 0, { type: 'catch' });
      }
    }
    const level = bots[state.turn] ?? 'easy';
    state = step(state, state.turn, chooseMove(viewFor(state, state.turn), level, random));
  }
  return state;
}

// How often one player beats a table of others, where 1 is a fair share.
export function strength(
  rules: Rules,
  one: Level,
  others: Level,
  players: number,
  matches: number,
) {
  let wins = 0;
  for (let match = 0; match < matches; match++) {
    const seat = match % players;
    const bots = Array.from({ length: players }, (_, other) => (other === seat ? one : others));
    if (playMatch(rules, bots, match + 1).winner === seat) wins += 1;
  }
  return (wins / matches) * players;
}
