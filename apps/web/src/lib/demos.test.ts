import { pawnsLeft } from '@siji/engine';
import { expect, test } from 'vitest';
import { strings } from '../strings';
import { demos, raceDemo } from './demos';

test('the demo of Siji-do has a caption for every scene, and ends with all pawns at home', () => {
  expect(strings.howToPlay.demo.captions.sijido).toHaveLength(raceDemo.length);
  // Someone is kicked out along the way.
  expect(raceDemo.some(({ race }) => race.pawns[1]?.some(({ covered }) => covered))).toBe(true);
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
