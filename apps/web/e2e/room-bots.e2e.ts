import { expect, test, type Page } from './test';
import { strings } from '../src/strings';
import { capture, takeStep } from './player';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const botSwitch = (page: Page) =>
  page.getByRole('switch', { name: new RegExp(strings.roomBots.name) });

async function createRoom(page: Page, people: number, game: keyof typeof strings.games.names) {
  await page.goto('/buat-room');
  await page.getByRole('textbox', { name: strings.createRoom.names }).fill('Adit');
  await button(page, strings.games.names[game]).click();
  await button(page, strings.createRoom.people(people)).click();
  await button(page, strings.createRoom.start).click();
  await expect(botSwitch(page)).toBeVisible();
}

async function playOn(page: Page, until: () => Promise<boolean>) {
  for (let step = 0; step < 5_000; step++) {
    if (await until()) return;
    if ((await takeStep(page)) !== 'acted') await page.waitForTimeout(50);
  }
  throw new Error('The match did not get there');
}

test('one person plays a whole match against a bot in a room, and another', async ({ page }) => {
  await createRoom(page, 2, 'siji');
  await expect(page.getByText(strings.lobby.autoStart)).toBeVisible();
  await botSwitch(page).click();
  await expect(page.getByText('Klepon')).toBeVisible();
  await button(page, strings.bots.levels.easy).click();
  await expect(button(page, strings.bots.levels.easy)).toHaveAttribute('aria-pressed', 'true');
  await button(page, strings.lobby.start).click();

  const again = button(page, strings.results.playAgain);
  await playOn(page, () => again.isVisible());
  await expect(page.getByText('Klepon').first()).toBeVisible();
  await expect(botSwitch(page)).toBeVisible();
  await capture(page, 'room-bots-results');
  await again.click();
  await expect(page.getByRole('group', { name: strings.table.yourHand })).toBeVisible();
});

test('two friends and two bots share a room, and a bot makes way for a friend', async ({
  page,
  browser,
}) => {
  await createRoom(page, 4, 'nolak');
  await expect(button(page, strings.lobby.start)).toBeDisabled();
  await botSwitch(page).click();
  await expect(page.getByText(strings.roomBots.seat, { exact: true })).toHaveCount(3);
  await capture(page, 'room-bots-lobby');
  for (const [width, height] of [
    [320, 568],
    [360, 740],
    [1280, 800],
  ] as const) {
    await page.setViewportSize({ width, height });
    await capture(page, `room-bots-lobby-${width}`);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 390, height: 844 });

  // The rules that need people are not offered while bots play.
  await button(page, strings.lobby.editRules).click();
  await expect(page.getByText(strings.setup.turnTimer)).toBeVisible();
  await expect(page.getByText(strings.houseRules.punishment.name)).toHaveCount(0);
  await button(page, strings.rulesEditor.save).click();

  const rani = await (await browser.newContext()).newPage();
  await rani.goto(page.url());
  await rani.getByRole('textbox').fill('Rani');
  await button(rani, strings.joinRoom.start).click();
  await expect(rani.getByText(strings.lobby.waitForHost('Adit'))).toBeVisible();
  await expect(botSwitch(rani)).toHaveCount(0);
  await expect(page.getByText(strings.roomBots.seat, { exact: true })).toHaveCount(2);
  await button(page, strings.lobby.start).click();

  // Each of the two gets a turn twice, so the bots between them have moved.
  const turns = [0, 0];
  for (let step = 0; step < 1_200 && Math.min(...turns) < 2; step++) {
    const results = await Promise.all([takeStep(page), takeStep(rani)]);
    results.forEach((result, player) => {
      if (result === 'acted') turns[player] = (turns[player] ?? 0) + 1;
    });
    if (!results.includes('acted')) await page.waitForTimeout(50);
  }
  expect(Math.min(...turns)).toBeGreaterThanOrEqual(2);
  await expect(rani.getByText('Lemper').first()).toBeVisible();
  await capture(page, 'room-bots-table');
});

test('someone who watches is back in the lobby once only bots are left', async ({
  page,
  browser,
}) => {
  await createRoom(page, 3, 'juragan');
  const budi = await (await browser.newContext()).newPage();
  await budi.goto(page.url());
  await button(budi, strings.joinRoom.watch).click();
  await expect(budi.getByText(strings.watch.waiting)).toBeVisible();
  await botSwitch(page).click();
  await button(page, strings.lobby.start).click();
  await expect(budi.getByRole('group', { name: strings.trading.board })).toBeVisible();
  await button(page, strings.table.openMenu).click();
  await button(page, strings.menu.leave).click();
  await expect(budi.getByText(strings.watch.waiting)).toBeVisible();
  await expect(budi.getByText('Klepon')).toHaveCount(0);
});
