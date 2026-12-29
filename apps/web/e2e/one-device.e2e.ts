import { expect, test, type Page } from '@playwright/test';
import { strings } from '../src/strings';

const screenshotDir = process.env.SCREENSHOT_DIR;

// Saves the first sighting of each screen when SCREENSHOT_DIR is set, for visual review.
const seen = new Set<string>();
async function capture(page: Page, name: string) {
  if (!screenshotDir || seen.has(name)) return;
  seen.add(name);
  await page.screenshot({ path: `${screenshotDir}/${name}.png` });
}

// Plays like a careless player: first playable card, otherwise draw, keep, or accept.
async function playMatch(page: Page) {
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
  for (let step = 0; step < 5_000; step++) {
    if (await button(strings.results.playAgain).isVisible()) return;
    if (await button(strings.results.nextRound).isVisible()) {
      await capture(page, 'results-round');
      await button(strings.results.nextRound).click();
      continue;
    }
    if (await button(strings.passDevice.reveal).isVisible()) {
      await capture(page, 'pass-device');
      await button(strings.passDevice.reveal).click();
      continue;
    }
    if (await button(strings.colorPicker.cancel).isVisible()) {
      await capture(page, 'color-picker');
      await button(new RegExp(`^${strings.colors.koral}$`)).click();
      continue;
    }
    const accept = page.getByRole('button', { name: /^Ambil \d+ kartu/ });
    if (await accept.isVisible()) {
      await capture(page, 'penalty');
      await accept.click();
      continue;
    }
    await capture(page, 'table');
    const playable = page
      .getByRole('group', { name: strings.table.yourHand })
      .locator('button[aria-disabled="false"]');
    if ((await playable.count()) > 0) {
      // Cards overlap, so tap the visible left edge like a thumb would.
      await playable.first().click({ position: { x: 20, y: 40 } });
      await playable.first().click({ position: { x: 20, y: 40 } });
      continue;
    }
    if (await button(strings.table.keep).isVisible()) await button(strings.table.keep).click();
    else await button(strings.table.draw).click();
  }
  throw new Error('The match did not finish');
}

for (const [match, label] of [
  ['one', strings.matchLengths.one],
  ['bestOf3', strings.matchLengths.bestOf3],
  ['points500', strings.matchLengths.points500],
] as const) {
  test(`a ${match} match on one device can be played to the end`, async ({ page }) => {
    await page.goto('/');
    await capture(page, 'home');
    await page.getByRole('button', { name: strings.playOnOneDevice }).click();
    await page.getByRole('textbox', { name: strings.setup.player(1) }).fill('Adit');
    await page.getByRole('textbox', { name: strings.setup.player(2) }).fill('Rani');
    await page.getByRole('button', { name: label.replace('\n', ' ') }).click();
    for (const rule of ['stack', 'challenge'] as const) {
      const toggle = page.getByRole('switch', { name: strings.houseRules[rule].name });
      if ((await toggle.getAttribute('aria-checked')) === 'false') await toggle.click();
    }
    await capture(page, 'setup');
    await page.getByRole('button', { name: strings.setup.start }).click();
    await playMatch(page);
    await capture(page, `results-${match}`);
    await expect(page.getByRole('button', { name: strings.results.playAgain })).toBeVisible();
  });
}
