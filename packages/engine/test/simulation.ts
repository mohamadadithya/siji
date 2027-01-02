import * as fc from 'fast-check';
import {
  apply,
  canTeamUp,
  createGame,
  marketMoves,
  matchesFor,
  maxPlayers,
  lacksJudge,
  seatLimit,
  minPlayers,
  raceMoves,
} from '../src/index';
import type { Action, Color, GameEvent, GameState, Rules, Seat } from '../src/index';

export const rulesArbitrary: fc.Arbitrary<Rules> = fc.record({
  game: fc.constantFrom('siji', 'ngitung', 'nolak', 'sijido', 'juragan'),
  match: fc.constantFrom('one', 'bestOf3', 'points'),
  pointsTarget: fc.constantFrom(200, 500, 1000),
  handSize: fc.constantFrom(5, 7, 10),
  stack: fc.boolean(),
  wild4OnDraw2: fc.boolean(),
  challenge: fc.boolean(),
  drawUntil: fc.boolean(),
  teams: fc.boolean(), // dropped by runMatch when the number of players does not allow it
  punishment: fc.boolean(),
  dare: fc.constantFrom('off', 'together', 'remote'),
  juryTime: fc.constant(60),
  board: fc.constantFrom('near', 'middle', 'far'),
  adult: fc.constant(false),
  callPenalty: fc.constantFrom(2, 4),
  sevenZero: fc.boolean(),
  timer: fc.constantFrom(0, 20, 30),
  duration: fc.constantFrom(0, 5, 10, 15),
});

export const playersArbitrary = fc.integer({ min: minPlayers, max: maxPlayers });

export const rngArbitrary = fc.array(fc.nat({ max: 0xffffffff }), { minLength: 4, maxLength: 4 });

// Test-only action picker (xorshift32), separate from the engine's rngState.
function chooser(seed: number) {
  let x = seed >>> 0 || 1;
  return (n: number) => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x % n;
  };
}

const colors: Color[] = ['koral', 'kunyit', 'laut', 'plum'];

function shuffled<T>(items: T[], pick: (n: number) => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = pick(i + 1);
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

// Candidate actions in random order; the first one the engine accepts is used.
function candidates(state: GameState, pick: (n: number) => number): [Seat, Action][] {
  const me = state.turn;
  const rev = state.rev;
  if (state.phase === 'paused') return [[me, { type: pick(20) === 0 ? 'forfeit' : 'resume' }]];
  if (state.phase === 'roundOver') return [[me, { type: 'nextRound' }]];

  const players = state.hands.map((_, seat) => seat as Seat).filter((seat) => !state.out[seat]);
  const anyone = () => players[pick(players.length)] ?? me;
  const extras: [Seat, Action][] = [];
  if (pick(10) === 0) extras.push([anyone(), { type: 'catch' }]);
  if (pick(400) === 0) extras.push([anyone(), { type: 'forfeit' }]);
  if (pick(4) === 0) extras.push([anyone(), { type: 'call' }]);
  if (pick(60) === 0) extras.push([me, { type: 'timeout' }]);
  if (pick(200) === 0) extras.push([me, { type: 'pause' }]);
  // Someone comes to judge the last two players, or leaves again.
  if (pick(60) === 0) {
    const judge = lacksJudge(state) ? { seat: 9 as Seat, away: pick(2) === 0 } : null;
    extras.push([me, { type: 'judge', judge }]);
  }
  // Rejected without a match time, or once it has run out.
  if (pick(60) === 0) extras.push([me, { type: 'timeUp' }]);

  const plays = shuffled(state.hands[me] ?? [], pick).map((card): [Seat, Action] => [
    me,
    { type: 'play', cardId: card.id, color: colors[pick(4)], target: anyone(), rev },
  ]);
  const decisions = shuffled<[Seat, Action]>(
    [
      [me, { type: 'accept', rev }],
      [me, { type: 'challenge', rev }],
      [me, { type: 'keep', rev }],
      [me, { type: 'answerDare', brave: pick(3) > 0, rev }],
    ],
    pick,
  );
  if (state.phase === 'place') {
    const cards = shuffled(state.hands[me] ?? [], pick);
    return [
      ...extras,
      ...cards.map(({ id }): [Seat, Action] => [me, { type: 'place', cardId: id, rev }]),
    ];
  }
  if (state.rules.game === 'ngitung' && state.phase === 'turn') {
    const matches = shuffled(matchesFor(state.shelf, state.hands[me] ?? []), pick);
    const others = shuffled<[Seat, Action]>(
      [
        [me, { type: 'draw', rev }],
        [me, { type: 'endTurn', rev }],
      ],
      pick,
    );
    const moves = matches.map((one): [Seat, Action] => [me, { type: 'match', ...one, rev }]);
    return [...extras, ...(pick(5) === 0 ? [...others, ...moves] : [...moves, ...others])];
  }
  if (state.rules.game === 'nolak' && state.phase === 'turn') {
    const moves = state.plates.flatMap(({ card }): [Seat, Action][] => [
      [me, { type: 'take', cardId: card.id, rev }],
      [me, { type: 'refuse', cardId: card.id, rev }],
    ]);
    if (pick(10) === 0) extras.push([me, { type: 'force', rev }]);
    return [...extras, ...shuffled(moves, pick)];
  }
  if (state.race && state.phase === 'turn') {
    if (state.race.die === null) return [...extras, [me, { type: 'roll', rev }]];
    if (pick(5) === 0) extras.push([me, { type: 'makeOne', rev }]);
    const moves = shuffled(raceMoves(state.race, me), pick);
    return [
      ...extras,
      ...moves.map(({ pawn }): [Seat, Action] => [me, { type: 'move', pawn, rev }]),
    ];
  }
  if (state.market) {
    const moves = shuffled(marketMoves(state.market, state.phase, me), pick);
    return [...extras, ...moves.map((move): [Seat, Action] => [me, Object.assign({ rev }, move)])];
  }
  if (state.phase === 'judging') {
    const challenge = state.dare?.challenge ?? -1;
    const judges = state.judge ? [state.judge.seat] : [];
    const votes = shuffled([...players, ...judges], pick).map((seat): [Seat, Action] => [
      seat,
      { type: 'vote', success: pick(2) === 0, challenge },
    ]);
    return [...extras, ...votes];
  }
  if (state.phase === 'reward') {
    const drops = shuffled(state.hands[me] ?? [], pick);
    return [
      ...extras,
      ...drops.map(({ id }): [Seat, Action] => [me, { type: 'dropCard', cardId: id, rev }]),
    ];
  }
  const draw: [Seat, Action] = [me, { type: 'draw', rev }];
  const main = pick(5) === 0 ? [draw, ...plays, ...decisions] : [...plays, ...decisions, draw];
  return [...extras, ...main];
}

function firstAccepted(state: GameState, actions: [Seat, Action][]) {
  for (const [seat, action] of actions) {
    const result = apply(state, seat, action);
    if (result.ok) return { ...result, seat, action };
  }
  return null;
}

export type Step = {
  before: GameState;
  state: GameState;
  events: GameEvent[];
  seat: Seat;
  action: Action;
};

// Plays one match to the end. Fails if no action is legal or the match never ends.
export function runMatch(
  rules: Rules,
  rngState: number[],
  seed: number,
  onStep: (step: Step) => void,
  seats = 2,
): GameState {
  const pick = chooser(seed);
  const players = Math.min(seats, seatLimit(rules));
  let state = createGame({ ...rules, teams: rules.teams && canTeamUp(players) }, rngState, players);
  // Two players with WANI! cards start with someone to judge.
  if (players === 2) state.judge = { seat: 2, away: false };
  const begin: Action = { type: 'nextRound' };
  const first = apply(state, 0, begin);
  if (!first.ok) throw new Error(`First round failed: ${first.code}`);
  onStep({ ...first, before: state, seat: 0, action: begin });
  state = first.state;

  for (let step = 0; step < 20_000; step++) {
    if (state.phase === 'matchOver') return state;
    const accepted = firstAccepted(state, candidates(state, pick));
    if (!accepted) throw new Error(`Stuck in phase ${state.phase}`);
    onStep({ ...accepted, before: state });
    state = accepted.state;
  }
  throw new Error('Match did not finish after 20,000 actions');
}

// Replaces expect across thousands of actions, where expect is too slow.
export function check(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

// Every quoted string in the JSON, such as card ids or drawnCardId, plus the punctuation between
// them.
export const quotedTokens = (value: unknown) => new Set(JSON.stringify(value).split('"'));
