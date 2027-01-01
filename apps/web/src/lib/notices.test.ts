import type { GameEvent } from '@siji/engine';
import { describe, expect, test } from 'vitest';
import { strings } from '../strings';
import { noticeFor } from './notices';

const text = strings.notices;
const names = ['Adit', 'Rani', 'Budi', 'Sari'];
const notice = (events: GameEvent[]) => noticeFor(events, 0, (seat) => names[seat] ?? '');

describe('notices for player 0 against Rani', () => {
  test('moves of the opponent that leave no card on the table are announced', () => {
    expect(notice([{ type: 'drew', seat: 1, count: 1 }])).toBe(text.drew('Rani', 1));
    expect(notice([{ type: 'kept', seat: 1 }])).toBe(text.kept('Rani'));
    expect(notice([{ type: 'called', seat: 1 }])).toBe(text.called('Rani'));
  });

  test('my own draws and calls are not announced to me', () => {
    expect(notice([{ type: 'drew', seat: 0, count: 2 }])).toBeNull();
    expect(notice([{ type: 'called', seat: 0 }])).toBeNull();
  });

  test('the end of the match time and a tie outrank the move they come with', () => {
    expect(notice([{ type: 'timeUp' }])).toBe(text.timeUp);
    expect(notice([{ type: 'drew', seat: 1, count: 1 }, { type: 'tied' }])).toBe(text.tied);
  });

  test('a catch names who was caught', () => {
    const caughtMe: GameEvent[] = [
      { type: 'caught', seat: 0 },
      { type: 'drew', seat: 0, count: 2 },
    ];
    expect(notice(caughtMe)).toBe(text.caughtYou(2));
    const caughtRani: GameEvent[] = [
      { type: 'caught', seat: 1 },
      { type: 'drew', seat: 1, count: 4 },
    ];
    expect(notice(caughtRani)).toBe(text.caught('Rani', 4));
  });

  test('in Siji Ngitung, two cards in one color name who drew for them', () => {
    const matched: GameEvent = {
      type: 'matched',
      seat: 1,
      target: { id: 'seven', color: 'laut', face: { kind: 'number', value: 7 } },
      cards: [
        { id: 'four', color: 'laut', face: { kind: 'number', value: 4 } },
        { id: 'three', color: 'laut', face: { kind: 'number', value: 3 } },
      ],
      sameColor: true,
    };
    expect(notice([matched, { type: 'drew', seat: 0, count: 1 }])).toBe(text.sameColorYou('Rani'));
    expect(notice([matched, { type: 'drew', seat: 2, count: 1 }])).toBe(text.drew('Budi', 1));
    expect(notice([{ ...matched, sameColor: false }])).toBe(text.matched('Rani', 2));
    expect(notice([{ type: 'placed', seat: 1, card: matched.target }])).toBe(text.placed('Rani'));
    expect(notice([{ ...matched, seat: 0, sameColor: false }])).toBeNull();
  });

  test('in Siji Nolak, what the others do with a plate, and who has to take one', () => {
    const card = { id: 'six', color: 'laut', face: { kind: 'number', value: 6 } } as const;
    const took: GameEvent = { type: 'took', seat: 1, card, tea: 2 };
    expect(notice([took])).toBe(text.took('Rani', 'Laut 6', 2));
    expect(notice([{ ...took, seat: 0 }])).toBeNull();
    expect(notice([{ type: 'refused', seat: 1, card }])).toBe(text.refusedPlate('Rani', 'Laut 6'));
    expect(notice([{ type: 'forced', seat: 0, from: 1 }])).toBe(text.forcedYou('Rani'));
    expect(notice([{ type: 'forced', seat: 2, from: 1 }])).toBe(text.forced('Rani', 'Budi'));
  });

  test('swapped hands are announced to both players', () => {
    expect(notice([{ type: 'swapped', seats: [0, 1] }])).toBe(text.swapped);
  });

  test('with more players, a swap names who swapped, or says every hand moved on', () => {
    expect(notice([{ type: 'swapped', seats: [1, 2] }])).toBe(text.swappedBetween('Rani', 'Budi'));
    expect(notice([{ type: 'swapped', seats: [0, 1, 2] }])).toBe(text.passedAlong);
  });

  test('a player leaving the match is announced', () => {
    expect(notice([{ type: 'removed', seat: 2 }])).toBe(text.removed('Budi'));
  });

  test('another player catching a third one names who was caught', () => {
    const caughtBudi: GameEvent[] = [
      { type: 'caught', seat: 2 },
      { type: 'drew', seat: 2, count: 2 },
    ];
    expect(notice(caughtBudi)).toBe(text.caught('Budi', 2));
  });

  test('a challenge says whether it was a bluff, ahead of the draw it causes', () => {
    const bluff: GameEvent[] = [
      { type: 'challenged', seat: 0, bluff: true },
      { type: 'drew', seat: 1, count: 4 },
    ];
    expect(notice(bluff)).toBe(text.bluff);
    expect(notice([{ type: 'challenged', seat: 1, bluff: false }])).toBe(text.noBluff);
  });

  test('a reshuffle is announced, and plain plays are not', () => {
    expect(notice([{ type: 'reshuffled' }])).toBe(text.reshuffled);
    const card = { id: 'a', color: 'laut', face: { kind: 'number', value: 3 } } as const;
    expect(notice([{ type: 'played', seat: 1, card, color: 'laut' }])).toBeNull();
  });
});

test('a round with teams starts by naming the teammates', () => {
  const started: GameEvent = { type: 'roundStarted', round: 1, turn: 0 };
  const nameOf = () => '';
  expect(noticeFor([started], 0, nameOf, ['Budi'])).toBe(strings.teams.with('Budi'));
  expect(noticeFor([started], 0, nameOf)).toBeNull();
});

test('the end of a dare outranks the cards it costs', () => {
  const drew: GameEvent = { type: 'drew', seat: 1, count: 4 };
  const judged = (seat: 0 | 1, success: boolean): GameEvent => ({
    type: 'judged',
    seat,
    success,
    yes: 1,
    no: 1,
  });
  expect(notice([judged(1, false), drew])).toBe(text.failed('Rani', 4));
  expect(notice([judged(0, false)])).toBe(text.failedYou(4));
  expect(notice([judged(1, true)])).toBe(text.succeeded('Rani'));
  expect(notice([{ type: 'dareAnswered', seat: 1, brave: false }, drew])).toBe(
    text.refused('Rani', 2),
  );
  expect(notice([{ type: 'dareAnswered', seat: 1, brave: true }])).toBeNull();
});

describe('notices on the board of Siji-do', () => {
  const rolled: GameEvent = { type: 'rolled', seat: 1, die: 6, stuck: false };
  const home: GameEvent = { type: 'moved', seat: 1, pawn: 0, from: 50, to: 56, home: true };
  const kick = (seat: 0 | 2): GameEvent => ({ type: 'kicked', seat, pawn: 0, from: 1 });

  test('a kick outranks a pawn that gets home, and both outrank the roll', () => {
    expect(notice([rolled])).toBe(text.rolled('Rani', 6));
    expect(notice([rolled, home])).toBe(text.pawnHome('Rani'));
    expect(notice([rolled, home, kick(2)])).toBe(text.kicked('Rani', 'Budi'));
    expect(notice([kick(2), kick(0)])).toBe(text.kickedYou('Rani'));
    expect(notice([{ type: 'madeOne', seat: 1, die: 6 }])).toBe(text.madeOne('Rani', 6));
  });

  test('a roll that moves nothing is announced, also my own', () => {
    expect(notice([{ type: 'rolled', seat: 1, die: 3, stuck: true }])).toBe(text.stuck('Rani', 3));
    expect(notice([{ type: 'rolled', seat: 0, die: 3, stuck: true }])).toBe(text.stuckYou(3));
    const third = (seat: 0 | 1): GameEvent => ({
      type: 'rolled',
      seat,
      die: 6,
      stuck: true,
      third: true,
    });
    expect(notice([third(1)])).toBe(text.thirdSix('Rani'));
    expect(notice([third(0)])).toBe(text.thirdSixYou);
  });

  test('my own roll and an ordinary step are not announced', () => {
    expect(notice([{ type: 'rolled', seat: 0, die: 2, stuck: false }])).toBeNull();
    expect(notice([{ type: 'moved', seat: 1, pawn: 0, from: 3, to: 5, home: false }])).toBeNull();
  });
});
