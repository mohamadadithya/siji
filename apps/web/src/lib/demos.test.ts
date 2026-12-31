import { expect, test } from 'vitest';
import { strings } from '../strings';
import { demos } from './demos';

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
