import { marketMoves, pawnsLeft, propertiesOf, rentOf } from '@siji/engine';
import { expect, test } from 'vitest';
import { strings } from '../strings';
import { demos, marketDemo, raceDemo } from './demos';
import { coinChanges } from './market';
import { cueOf, framesOf } from '@siji/protocol/walk';

test('the demo of Siji-do has a caption for every scene, and ends with all pawns at home', () => {
  expect(strings.howToPlay.demo.captions.sijido).toHaveLength(raceDemo.length);
  // Someone is kicked out along the way.
  const moves = raceDemo.slice(1).flatMap(({ race }, before) => {
    const from = raceDemo[before];
    return from ? framesOf(from.race, race) : [];
  });
  expect(moves.map(cueOf)).toContain('kick');
  const last = raceDemo.at(-1);
  expect(last?.won && pawnsLeft(last.race, 0)).toBe(0);
});

test.each(Object.entries(demos))('the demo of %s can be shown', (game, scenes) => {
  expect(strings.howToPlay.demo.captions[game as keyof typeof demos]).toHaveLength(scenes.length);
  for (const { table, hand, rivalCards = [], focus = [] } of scenes) {
    const cards = [
      ...table.flatMap(({ card, matched = [] }) => [card, ...matched]),
      ...hand,
      ...rivalCards,
    ];
    // A card in two places at once could not fly from one to the other.
    expect(new Set(cards).size).toBe(cards.length);
    expect(cards).toEqual(expect.arrayContaining(focus));
  }
});

test('the demo of Siji Juragan adds up', () => {
  const captions = strings.howToPlay.demo.captions.juragan;
  expect(captions).toHaveLength(marketDemo.length);
  for (const [index, { market, events, part }] of marketDemo.entries()) {
    const before = marketDemo[index - 1];
    for (const event of events) {
      if (event.type === 'walked') expect(market.cells[event.seat]).toBe(event.to);
      if (event.type === 'haggled') expect(event.rent).toBe(rentOf(market, 12));
    }
    if (before?.part !== part) {
      // A new part starts with the pawns in place.
      expect(events).toEqual([]);
      continue;
    }
    const changes = coinChanges(events);
    expect(market.coins).toEqual(
      before.market.coins.map((coins, seat) => coins + (changes.get(seat as 0 | 1) ?? 0)),
    );
  }
  const [start, broke, last] = [0, -2, -1].map((index) => marketDemo.at(index)?.market);
  if (!start || !broke || !last) throw new Error('no scenes');
  expect([0, 1].map((seat) => propertiesOf(start, seat as 0 | 1).length)).toEqual([2, 2]);
  // The rival can neither pawn nor borrow any more, and owes the rent of Palembang.
  expect(marketMoves(broke, 'debt', 1)).toEqual([]);
  expect(rentOf(broke, 2)).toBe(8);
  expect(captions.at(-1)).toContain('Rp800 juta');
  expect(propertiesOf(last, 1)).toEqual([]);
});
