import { expect, test, type Page } from '@playwright/test';
import { apply, createGame, defaultRules, type Seat } from '@siji/engine';
import { strings } from '../src/strings';
import { capture } from './player';
import { number, resume } from './saved-match';

// A match against the best bots, who never forget "Siji!", with one card left for `caller`.
async function open(page: Page, players: number, caller: number) {
  const dealt = apply(createGame(defaultRules, [1, 2, 3, 4], players), 0, { type: 'nextRound' });
  if (!dealt.ok) throw new Error(dealt.code);
  const names = ['Adit', ...strings.bots.cast].slice(0, players);
  const hands = names.map((_, seat) =>
    seat === caller ? [number('last', 3)] : [1, 3, 5].map((n) => number(`${seat}-${n}`, n)),
  );
  const state = {
    ...dealt.state,
    turn: 0 as Seat,
    phase: 'turn' as const,
    hands,
    catchable: caller as Seat,
  };
  await resume(page, { names, state, shownSeat: 0, bots: 'hard' });
}

for (const [width, height] of [
  [390, 844],
  [320, 568],
  [1280, 800],
] as const) {
  test(`"Siji!" hangs right under the avatar of whoever says it, at ${width}`, async ({
    browser,
  }) => {
    for (const [players, caller] of [
      [2, 1],
      [4, 1],
      [4, 3],
      [5, 4],
      [10, 1],
      [10, 5],
      [10, 9],
    ] as const) {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
      await open(page, players, caller);
      const bubble = page.locator('header .speech');
      await expect(bubble).toBeVisible();
      const place = await bubble.evaluate((node) => {
        const box = node.getBoundingClientRect();
        const avatar = node.parentElement?.querySelector('.avatar')?.getBoundingClientRect();
        if (!avatar) throw new Error('no avatar');
        const middle = avatar.left + avatar.width / 2;
        return {
          seat: node.closest<HTMLElement>('[data-seat]')?.dataset.seat,
          under: box.top - avatar.bottom,
          above: middle > box.left && middle < box.right,
          inside: box.left >= 0 && box.right <= innerWidth,
        };
      });
      await capture(page, `called-${players}-${caller}-${width}`);
      expect(place).toMatchObject({ seat: String(caller), above: true, inside: true });
      expect(place.under).toBeGreaterThanOrEqual(0);
      expect(place.under).toBeLessThan(16);
      await page.close();
    }
  });
}

test('your own "Siji!"', async ({ page }) => {
  await open(page, 4, 0);
  await page.getByRole('button', { name: strings.table.call }).first().click();
  await expect(page.locator('.speech.mine')).toBeVisible();
  await capture(page, 'called-mine');
});
