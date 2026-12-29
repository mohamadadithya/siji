import { expect, test, type Page } from '@playwright/test';
import { strings } from '../src/strings';
import { capture, takeStep } from './player';

async function playMatch(page: Page) {
  for (let step = 0; step < 5_000; step++) {
    if ((await takeStep(page)) === 'finished') return;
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
