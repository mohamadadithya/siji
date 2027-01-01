import { expect, test, type Page } from '@playwright/test';
import { strings } from '../src/strings';
import { capture, takeStep } from './player';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const { bots, games } = strings;

for (const game of ['siji', 'ngitung', 'nolak', 'sijido', 'juragan'] as const) {
  test(`one person plays ${game} against bots, and never hands the phone over`, async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto('/');
    await button(page, strings.splash.start).click();
    await expect(button(page, bots.title)).toBeVisible();
    await page.clock.runFor(1_000);
    await capture(page, 'bots-home');
    await button(page, bots.title).click();
    await button(page, games.names[game]).click();
    await button(page, bots.bots(2)).click();
    await button(page, bots.levels.easy).click();
    // Only the rules that work without other people.
    for (const missing of [strings.dareRule.title, strings.houseRules.punishment.name]) {
      await expect(page.getByText(missing)).toHaveCount(0);
    }
    await expect(page.getByText(strings.houseRules.teams.name)).toHaveCount(0);
    await capture(page, `bots-setup-${game}`);
    await button(page, bots.start).click();
    await expect(page.getByText('Klepon').first()).toBeVisible();

    let finished = false;
    for (let step = 0; step < 1_500 && !finished; step++) {
      finished = (await takeStep(page)) === 'finished';
      await expect(button(page, strings.passDevice.reveal)).toHaveCount(0);
      await page.clock.runFor(1_000);
      if (step === 6) {
        await capture(page, `bots-table-${game}`);
        await page.reload();
        await expect(page.getByText('Klepon').first()).toBeVisible();
      }
    }
    expect(finished).toBe(true);
    await page.clock.runFor(2_000);
    await expect(page.getByText(bots.against('easy')).filter({ visible: true })).toBeVisible();
    await capture(page, `bots-results-${game}`);
    await button(page, strings.results.playAgain).click();
    await expect(page.getByText('Klepon').first()).toBeVisible();
    await page.clock.runFor(2_000);
    await button(page, strings.table.openMenu).click();
    const menu = page.getByRole('dialog', { name: strings.menu.title });
    await expect(menu.getByText(bots.against('easy'))).toBeVisible();
    await button(page, strings.menu.leave).click();

    // The choices are remembered.
    await page.clock.runFor(1_000);
    await button(page, bots.title).click();
    await expect(button(page, bots.levels.easy)).toHaveAttribute('aria-pressed', 'true');
    await expect(button(page, bots.bots(2))).toHaveAttribute('aria-pressed', 'true');
  });
}
