import * as fc from 'fast-check';
import { test } from 'vitest';
import {
  hasDares,
  homeSteps,
  isCounting,
  isRacing,
  isRefusing,
  isTrading,
  raceMoves,
  shelfLimit,
  type GameState,
  type Rules,
} from '../src/index';
import { check, playersArbitrary, rngArbitrary, rulesArbitrary, runMatch } from './simulation';

function deckSize(rules: Rules): number {
  if (isRacing(rules) || isTrading(rules)) return 0;
  if (isRefusing(rules)) return 40;
  return hasDares(rules) ? 112 : 108;
}

const allCards = (state: GameState) => [
  ...state.hands.flat(),
  ...state.drawPile,
  ...state.discard,
  ...state.shelf.flatMap(({ card, matched }) => [card, ...matched]),
  ...state.plates.map(({ card }) => card),
  ...state.taken.flat(),
  ...state.aside,
];

function checkRace({ rules, race, out, turn, phase, pausedFrom }: GameState): void {
  check((race !== null) === isRacing(rules), 'a race in the wrong game');
  if (!race) return;
  race.pawns.forEach((pawns, seat) => {
    check(pawns.length === (out[seat] ? 0 : 4), `${pawns.length} pawns`);
    check(
      pawns.every(({ steps }) => steps >= -1 && steps <= homeSteps(race)),
      'a pawn off the board',
    );
  });
  check(race.die === null || (race.die >= 1 && race.die <= 6), `die ${race.die}`);
  if ((pausedFrom ?? phase) !== 'turn' || race.die === null) return;
  check(raceMoves(race, turn).length > 0, 'a die without a move');
}

test('10,000 matches with random options and 2 to 10 players finish without getting stuck, no card is lost', async () => {
  await fc.assert(
    fc.property(
      rulesArbitrary,
      rngArbitrary,
      fc.nat(),
      playersArbitrary,
      (rules, rngState, seed, players) => {
        runMatch(
          rules,
          rngState,
          seed,
          ({ before, state }) => {
            const cards = allCards(state);
            // Teams are dropped when the number of players does not allow them.
            const size = deckSize(state.rules);
            check(cards.length === size, `Card count ${cards.length}`);
            check(new Set(cards.map((c) => c.id)).size === size, 'Duplicate card');
            const tea = [...state.tea, ...state.plates.map((plate) => plate.tea)];
            check(
              tea.every((teas) => teas >= 0),
              'less than no tea',
            );
            check(!state.forced || (state.pausedFrom ?? state.phase) === 'turn', 'still forced');
            checkRace(state);
            check(state.rev >= before.rev, 'rev went backwards');
            check(
              state.drawnCardId === null || [state.phase, state.pausedFrom].includes('drawn'),
              `drawnCardId in phase ${state.phase}`,
            );
            check(
              state.pending === null || [state.phase, state.pausedFrom].includes('respond'),
              `pending in phase ${state.phase}`,
            );
            const dare = ['dared', 'judging', 'reward'];
            check(
              (state.dare !== null) === dare.includes(state.pausedFrom ?? state.phase),
              `dare in phase ${state.phase}`,
            );
            check(
              state.owed === 0 || ['turn', 'place'].includes(state.pausedFrom ?? state.phase),
              `cards owed in phase ${state.phase}`,
            );
            check(
              state.shelf.length <= (isCounting(state.rules) ? shelfLimit : 0),
              `${state.shelf.length} cards on the shelf`,
            );
            check(
              state.out.filter((out) => !out).length >= 2 || state.phase === 'matchOver',
              'one player left',
            );
            const teams = state.teams?.filter((_, seat) => !state.out[seat]);
            check(
              !teams || new Set(teams).size === 2 || state.phase === 'matchOver',
              'one team left',
            );
            check(
              !state.out[state.turn] || state.phase === 'matchOver',
              'turn on a seat that is out',
            );
          },
          players,
        );
      },
    ),
    { numRuns: 10_000 },
  );
}, 300_000);
