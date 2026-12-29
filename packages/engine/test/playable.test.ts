import { expect, test } from 'vitest';
import { apply, playableCardIds, viewFor } from '../src/index';
import { ok, table } from './helpers';

test('own turn: cards matching color or number, or wild', () => {
  const state = table({
    hands: [['laut-1-a', 'koral-7-a', 'koral-3-a', 'wild-a'], ['plum-2-a']],
    top: 'laut-7-a',
  });
  expect(playableCardIds(viewFor(state, 0))).toEqual(['laut-1-a', 'koral-7-a', 'wild-a']);
});

test("opponent's turn: nothing is playable", () => {
  const state = table({ hands: [['laut-1-a'], ['laut-2-a']], top: 'laut-7-a' });
  expect(playableCardIds(viewFor(state, 1))).toEqual([]);
});

test('wild +4 is not playable while holding the active color, unless challenge is on', () => {
  const hands: [string[], string[]] = [['laut-1-a', 'wild4-a'], ['plum-2-a']];
  expect(playableCardIds(viewFor(table({ hands, top: 'laut-7-a' }), 0))).toEqual(['laut-1-a']);
  const challenge = table({ hands, top: 'laut-7-a', rules: { challenge: true } });
  expect(playableCardIds(viewFor(challenge, 0))).toEqual(['laut-1-a', 'wild4-a']);
});

test('drawn phase: only the card just drawn', () => {
  const state = ok(
    apply(
      table({ hands: [['laut-1-a'], ['plum-2-a']], top: 'laut-7-a', drawPile: ['laut-5-a'] }),
      0,
      { type: 'draw' },
    ),
  );
  expect(playableCardIds(viewFor(state, 0))).toEqual(['laut-5-a']);
});

test('respond phase: only same-kind cards to stack', () => {
  const state = ok(
    apply(
      table({
        rules: { stack: true },
        hands: [
          ['laut-draw2-a', 'laut-1-a'],
          ['koral-draw2-a', 'laut-2-a', 'wild4-a'],
        ],
        top: 'laut-7-a',
        drawPile: ['kunyit-1-a', 'kunyit-2-a'],
      }),
      0,
      { type: 'play', cardId: 'laut-draw2-a' },
    ),
  );
  expect(playableCardIds(viewFor(state, 1))).toEqual(['koral-draw2-a']);
});

test('round over: nothing is playable', () => {
  const state = ok(
    apply(table({ hands: [['laut-1-a'], ['laut-2-a']], top: 'laut-7-a' }), 0, {
      type: 'play',
      cardId: 'laut-1-a',
    }),
  );
  expect(playableCardIds(viewFor(state, 1))).toEqual([]);
});
