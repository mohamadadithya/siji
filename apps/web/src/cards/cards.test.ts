import { buildCountingDeck, buildDeck } from '@siji/engine';
import { expect, test } from 'vitest';
import { cardArt } from './cards';
import { cardLabel, cardProps } from './fromEngine';

test('the cards of Siji Ngitung show their number, and have a name of their own', () => {
  const shown = (id: string) => {
    const card = buildCountingDeck().find((one) => one.id === id);
    if (!card) throw new Error(`No card ${id}`);
    const { suit, face } = cardProps(card);
    return [cardArt(suit, face).text?.value, cardLabel(card)];
  };
  expect(shown('koral-10-a')).toEqual(['10', 'Koral 10']);
  expect(shown('laut-any-a')).toEqual(['1-10', 'Laut Bebas']);
  expect(shown('two-a')).toEqual(['2', 'Loro']);
});

test.each([false, true])('cards that differ look different (night: %s)', (night) => {
  const looks = new Map<string, string>();
  for (const card of [...buildDeck(true), ...buildCountingDeck()]) {
    const { suit, face } = cardProps(card);
    const name = cardLabel(card);
    const look = JSON.stringify({ ...cardArt(suit, face, night), label: '' });
    expect(looks.get(look) ?? name).toBe(name);
    looks.set(look, name);
  }
});
