import { expect, test, type Page } from '@playwright/test';
import { strings } from '../src/strings';
import { handOverDelay } from '../src/transport/local';
import { capture, takeStep } from './player';

// While a finished move stays on screen before the hand-over, the test skips the wait.
async function playMatch(page: Page) {
  for (let step = 0; step < 5_000; step++) {
    const result = await takeStep(page);
    if (result === 'finished') return;
    if (result === 'waiting') await page.clock.fastForward(handOverDelay);
  }
  throw new Error('The match did not finish');
}

for (const [match, label] of [
  ['one', strings.matchLengths.one],
  ['bestOf3', strings.matchLengths.bestOf3],
  ['points', strings.matchLengths.points],
] as const) {
  test(`a ${match} match on one device can be played to the end`, async ({ page }) => {
    await page.clock.install();
    await page.goto('/');
    await capture(page, 'splash');
    await page.getByRole('button', { name: strings.splash.start }).click();
    await expect(page.getByRole('button', { name: strings.home.createRoom })).toBeVisible();
    await capture(page, 'home');
    await page.getByRole('button', { name: strings.playOnOneDevice }).click();
    await page.getByRole('textbox', { name: strings.setup.player(1) }).fill('Adit');
    await page.getByRole('textbox', { name: strings.setup.player(2) }).fill('Rani');
    await page.getByRole('button', { name: label.replace('\n', ' ') }).click();
    // The longest match: the smallest target, and room to run when every test runs at once.
    test.slow(match === 'points', 'plays several rounds');
    if (match === 'points') await page.getByRole('button', { name: '200', exact: true }).click();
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

test('four players on one device play a match with every rule on', async ({ page }) => {
  await page.clock.install();
  await page.goto('/satu-hp');
  const names = ['Adit', 'Rani', 'Budi', 'Sari'];
  for (const [index, name] of names.entries()) {
    if (index >= 2) await page.getByRole('button', { name: strings.setup.addPlayer }).click();
    await page.getByRole('textbox', { name: strings.setup.player(index + 1) }).fill(name);
  }
  await capture(page, 'setup-four');
  for (const rule of ['stack', 'challenge'] as const) {
    const toggle = page.getByRole('switch', { name: strings.houseRules[rule].name });
    if ((await toggle.getAttribute('aria-checked')) === 'false') await toggle.click();
  }
  await page.getByText(strings.setup.advanced).click();
  const swaps = page.getByRole('switch', { name: strings.houseRules.sevenZero.name });
  if ((await swaps.getAttribute('aria-checked')) === 'false') await swaps.click();
  await page.getByRole('button', { name: strings.setup.start }).click();
  await capture(page, 'table-four');
  await playMatch(page);
  await capture(page, 'results-four');
  await expect(page.getByRole('button', { name: strings.results.playAgain })).toBeVisible();
});
