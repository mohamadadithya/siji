import { expect, test } from '@playwright/test';
import { defaultRules } from '@siji/engine';
import { strings } from '../src/strings';
import { capture } from './player';
import { matchWith, resume } from './saved-match';

const draw = strings.table.draw;

test('a match of five minutes shows its clock', async ({ page }) => {
  await page.clock.install();
  await page.goto('/satu-hp');
  await page.getByRole('textbox', { name: strings.setup.player(1) }).fill('Adit');
  await page.getByRole('textbox', { name: strings.setup.player(2) }).fill('Rani');
  await page.getByRole('button', { name: strings.setup.minutes(5), exact: true }).click();
  await capture(page, 'match-time-setup');
  await page.getByRole('button', { name: strings.setup.start }).click();
  await expect(page.getByRole('timer')).toHaveText('5:00');
  await page.clock.runFor(61_000);
  await expect(page.getByRole('timer')).toHaveText('3:59');
});

test('when the time is up the turn is finished, and the fewest points win', async ({ page }) => {
  await page.clock.install();
  const rules = { ...defaultRules, duration: 5 } as const;
  await resume(page, { ...matchWith(3, { rules }), matchLeft: 20_000 });
  await expect(page.getByRole('timer')).toHaveText('0:20');
  await capture(page, 'match-time-table');
  await page.clock.runFor(20_000);
  await expect(page.getByText(strings.table.timeUp, { exact: true })).toBeVisible();
  await expect(page.getByText(strings.notices.timeUp)).toBeVisible();
  await capture(page, 'match-time-up');
  // Adit draws a 2 and holds 11 points against 9 each; Rani and Budi tie, so play goes on.
  await page.getByRole('button', { name: draw, exact: true }).click();
  await expect(page.getByText(strings.notices.tied)).toBeVisible();
  await capture(page, 'match-time-tied');
  await page.clock.runFor(1_000);
  await page.getByRole('button', { name: strings.passDevice.reveal }).click();
  // Rani draws as well, and Budi is alone in the lead.
  await page.getByRole('button', { name: draw, exact: true }).click();
  await expect(page.getByText(strings.results.timeUp)).toBeVisible();
  await page.clock.runFor(2_000);
  await capture(page, 'match-time-results');
  const ranking = page.getByRole('list', { name: strings.ranking.title });
  await expect(ranking.getByRole('listitem').first()).toContainText('Budi');
  await expect(ranking.getByRole('listitem').first()).toContainText(strings.ranking.left(9));
  // The winner's cards show too, as they decided the match.
  await expect(page.getByText(strings.results.yourCards)).toBeVisible();
});

test('teams see the points each side had left', async ({ page }) => {
  await page.clock.install();
  const rules = { ...defaultRules, duration: 5, teams: true } as const;
  const match = matchWith(4, { rules, teams: [0, 1, 0, 1], timeUp: true });
  await resume(page, match);
  await page.getByRole('button', { name: draw, exact: true }).click();
  // 9 each, and Adit drew a 2.
  await expect(page.getByText(/Tim B 18/)).toContainText('Tim A 20');
  await page.clock.runFor(2_000);
  await capture(page, 'match-time-teams');
});

for (const [width, height] of [
  [360, 540],
  [1280, 800],
] as const) {
  test(`the clock has room on a screen of ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const rules = { ...defaultRules, duration: 15, timer: 30 } as const;
    await resume(page, matchWith(4, { rules }));
    await expect(page.getByRole('timer')).toBeVisible();
    await capture(page, `match-time-${width}`);
  });
}
