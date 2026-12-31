import { expect, test, type Page } from '@playwright/test';
import type { Card } from '@siji/engine';
import { matchWith, number, resume } from './saved-match';

const koral = (id: string, face: Card['face']): Card => ({ id, color: 'koral', face });
const fits = (id: string) => koral(id, { kind: 'number', value: 4 });

// Seat 0 holds 14 cards, more than the screen shows; those at the given places can be played.
function longHand(playable: Record<number, Card>) {
  const { hands } = matchWith(2, {}).state;
  hands[0] = Array.from({ length: 14 }, (_, index) => playable[index] ?? number(`no-${index}`, 1));
  return matchWith(2, { hands });
}

const scrolled = (page: Page) => page.locator('.hand-area').evaluate((area) => area.scrollLeft);

// All of the card, clear of the 48 px that fade out at a side with more cards.
async function expectShown(page: Page, id: string) {
  await expect(async () => {
    const box = (await page.locator(`[data-card="${id}"]`).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  }).toPass({ timeout: 3_000 });
}

for (const place of [7, 13]) {
  test(`the hand opens scrolled to the only card that fits, at place ${place}`, async ({
    page,
  }) => {
    await resume(page, longHand({ [place]: fits('hidden') }));
    await expectShown(page, 'hidden');
    expect(await scrolled(page)).toBeGreaterThan(0);
  });
}

test('the hand stays put while a card that fits shows, then scrolls once only hidden ones are left', async ({
  page,
}) => {
  const skip = koral('skip', { kind: 'skip' });
  await resume(page, longHand({ 1: skip, 13: fits('hidden') }));
  const card = page.locator('[data-card="skip"]');
  await expect(card).toBeVisible();
  expect(await scrolled(page)).toBe(0);
  // With two players a skip keeps the turn, and only the last card still fits.
  for (let tap = 0; tap < 2; tap++) await card.click({ position: { x: 20, y: 40 } });
  await expectShown(page, 'hidden');

  // The player looks at the other cards: the hand does not pull back.
  await page.locator('.hand-area').evaluate((area) => (area.scrollLeft = 0));
  await page.waitForTimeout(500);
  expect(await scrolled(page)).toBe(0);
});

test('a card chosen with the arrow keys scrolls into view', async ({ page }) => {
  await resume(page, longHand({ 1: fits('shown'), 9: fits('hidden') }));
  await expect(page.locator('[data-card="shown"]')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-card="hidden"]')).toBeFocused();
  await expectShown(page, 'hidden');
});
