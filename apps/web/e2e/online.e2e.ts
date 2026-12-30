import { expect, test, type Browser, type Page } from '@playwright/test';
import { strings } from '../src/strings';
import { capture, takeStep } from './player';

async function phone(browser: Browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  return { context, page: await context.newPage() };
}

test('two browsers finish a match online, with one drop and reconnect', async ({ browser }) => {
  const adit = await phone(browser);
  await adit.page.goto('/');
  await adit.page.getByRole('button', { name: strings.home.createRoom }).click();
  await adit.page.getByRole('textbox', { name: strings.createRoom.names }).fill('Adit');
  await capture(adit.page, 'create-room');
  await adit.page.getByRole('button', { name: strings.createRoom.start }).click();
  await expect(adit.page.getByText(strings.lobby.autoStart)).toBeVisible();
  await capture(adit.page, 'lobby');
  const link = adit.page.url();
  expect(link).toMatch(/\/room\/[23456789A-HJKMNP-Z]{5}$/);

  const rani = await phone(browser);
  await rani.page.goto(link);
  await rani.page.getByRole('textbox').fill('Rani');
  await capture(rani.page, 'join-room');
  await rani.page.getByRole('button', { name: strings.joinRoom.start }).click();

  let raniPage: Page = rani.page;
  let moves = 0;
  let reconnected = false;
  for (let round = 0; round < 3_000; round++) {
    const results = await Promise.all([takeStep(adit.page), takeStep(raniPage)]);
    if (results.includes('finished')) break;
    if (results.includes('acted')) moves++;
    else await adit.page.waitForTimeout(50);

    // A few moves in, Rani's phone drops: the tab closes and the link is opened again.
    if (moves === 6 && !reconnected) {
      reconnected = true;
      await raniPage.close();
      await expect(adit.page.getByText(strings.disconnected.title('Rani'))).toBeVisible();
      await capture(adit.page, 'disconnected');
      raniPage = await rani.context.newPage();
      await raniPage.goto(link);
      await expect(adit.page.getByRole('group', { name: strings.table.yourHand })).toBeVisible();
    }
  }

  expect(reconnected).toBe(true);
  for (const page of [adit.page, raniPage]) {
    await expect(page.getByRole('button', { name: strings.results.playAgain })).toBeVisible();
  }
  await capture(adit.page, 'results-online');
});

test('a code without a room shows an error on the home screen', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: strings.home.roomCode }).fill('zzzzz');
  await page.getByRole('button', { name: strings.home.join }).click();
  await page.getByRole('textbox').fill('Budi');
  await page.getByRole('button', { name: strings.joinRoom.start }).click();
  await expect(page.getByText(strings.errors.room_not_found)).toBeVisible();
  await capture(page, 'home-wrong-code');
});
