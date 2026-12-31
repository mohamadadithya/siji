import { expect, test } from 'vitest';
import { isEmoji } from './emoji';

test.each(['👍', '😂😂', '🙏🏽', '👨‍👩‍👧', '❤️ 🔥'])('%s is only emoji', (text) => {
  expect(isEmoji(text)).toBe(true);
});

test.each(['Mantap 👍', '7', '+4', '10 🔥', 'ok', ' '])('"%s" is not only emoji', (text) => {
  expect(isEmoji(text)).toBe(false);
});
