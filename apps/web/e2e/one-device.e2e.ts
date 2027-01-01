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
    await page.getByRole('button', { name: label }).click();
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
  const ranking = page.getByRole('list', { name: strings.ranking.title });
  await expect(ranking.getByRole('listitem')).toHaveCount(4);
  await expect(ranking.getByRole('listitem').first()).toContainText(strings.ranking.place(1));
  await expect(page.getByRole('button', { name: strings.results.playAgain })).toBeVisible();
});

test('two teams of two play a match on one device', async ({ page }) => {
  await page.clock.install();
  await page.goto('/satu-hp');
  const teams = page.getByRole('switch', { name: strings.houseRules.teams.name });
  await expect(teams).toBeDisabled();
  for (const [index, name] of ['Adit', 'Rani', 'Budi', 'Sari'].entries()) {
    if (index >= 2) await page.getByRole('button', { name: strings.setup.addPlayer }).click();
    await page.getByRole('textbox', { name: strings.setup.player(index + 1) }).fill(name);
  }
  await teams.click();
  await page.getByRole('button', { name: strings.setup.start }).click();
  await playMatch(page);
  // The results show from the winner's side.
  await expect(page.getByRole('heading', { name: /^Timmu/ })).toBeVisible();
});

test('the last place takes a card after the match, and a new match clears it', async ({ page }) => {
  await page.clock.install();
  await page.goto('/satu-hp');
  await page.getByRole('textbox', { name: strings.setup.player(1) }).fill('Adit');
  await page.getByRole('textbox', { name: strings.setup.player(2) }).fill('Rani');
  await page.getByRole('switch', { name: strings.houseRules.punishment.name }).click();
  await page.getByRole('button', { name: strings.setup.start }).click();
  await playMatch(page);
  const text = strings.punishment;
  const punishment = page.getByRole('region', { name: text.title });
  await expect(punishment.getByRole('heading', { name: /(Adit|Rani) kena hukuman/ })).toBeVisible();
  await punishment.getByRole('button', { name: text.kinds.brave }).click();
  const card = punishment.getByRole('paragraph');
  const first = await card.innerText();
  expect(text.cards.brave).toContain(first);
  await capture(page, 'punishment');
  await punishment.getByRole('button', { name: text.swap }).click();
  await expect(card).not.toHaveText(first);
  await expect(punishment.getByRole('button')).toHaveCount(0);

  await page.getByRole('button', { name: strings.results.playAgain }).click();
  await page.clock.fastForward(handOverDelay);
  await expect(punishment).toHaveCount(0);
  await expect(page.getByRole('main')).toHaveCount(1);
});

async function startOneDevice(page: Page) {
  await page.goto('/satu-hp');
  await page.getByRole('textbox', { name: strings.setup.player(1) }).fill('Adit');
  await page.getByRole('textbox', { name: strings.setup.player(2) }).fill('Rani');
  await page.getByRole('button', { name: strings.setup.start }).click();
}

async function startBots(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: strings.splash.start }).click();
  await page.getByRole('button', { name: strings.bots.title }).click();
  await page.getByRole('button', { name: strings.bots.start, exact: true }).click();
}

// Starts a round in which a card other than a wild can be played, and finds where to hold it.
async function dealPlayable(page: Page, start: (page: Page) => Promise<void>) {
  const hand = page.getByRole('group', { name: strings.table.yourHand });
  // Deals are random: start again until a card other than a wild can be played.
  const playable = hand.locator('button[aria-disabled="false"]:not([aria-label^="Liar"])');
  for (let deal = 0; deal < 20 && (await playable.count()) === 0; deal++) {
    await page.goto('/satu-hp');
    await page.evaluate(() => localStorage.clear());
    await start(page);
    await expect(hand.getByRole('button').nth(6)).toBeVisible();
  }
  const card = playable.first();
  const label = (await card.getAttribute('aria-label')) ?? '';
  const count = await hand.getByRole('button').count();
  const box = (await card.boundingBox())!;
  // The cards overlap: hold the card by its left edge, which nothing covers.
  const x = box.x + 12;
  const y = box.y + 30;
  return { hand, card, label, count, x, y };
}

test('a card dragged up onto the table is played, and one let go low goes back', async ({
  page,
}) => {
  const { hand, card, label, count, x, y } = await dealPlayable(page, startOneDevice);

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 30, { steps: 5 });
  await page.mouse.up();
  await expect(hand.getByRole('button')).toHaveCount(count);
  await expect(card).toHaveAttribute('aria-pressed', 'false');

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y - 300, { steps: 10 });
  await page.mouse.up();
  await expect(page.getByRole('img', { name: strings.table.topCard(label) })).toBeVisible();
  await expect(hand.getByRole('button')).toHaveCount(count - 1);
});

test('a card flicked off the hand in one move is played', async ({ page }) => {
  const { hand, label, count, x, y } = await dealPlayable(page, startOneDevice);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y - 300);
  await page.mouse.up();
  await expect(page.getByRole('img', { name: strings.table.topCard(label) })).toBeVisible();
  await expect(hand.getByRole('button')).toHaveCount(count - 1);
});

test('a held card that leaves the hand does not stay stuck on screen', async ({ page }) => {
  const { card, x, y } = await dealPlayable(page, startBots);
  const id = await card.getAttribute('data-card');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 100, { steps: 5 });
  await expect(page.locator('.dragged')).toBeVisible();
  // The card is played by keyboard while the finger still holds it.
  await card.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator(`[data-card="${id}"]`)).toHaveCount(0);
  await expect(page.locator('.dragged')).toHaveCount(0);
  await page.mouse.up();
});

// Phone heights left after the browser's toolbars. Every screen of the game fills the height
// exactly: the page does not scroll, no button is cut off, and nothing spills out of a button.
// A phone shorter than 540 px may scroll instead, and so may a penalty with more than three
// choices (several cards to stack) on the shortest one.
const allNames = [
  'Adit',
  'Rani',
  'Budi',
  'Sari',
  'Eko',
  'Fitri',
  'Gita',
  'Maximilianus',
  'Hadi',
  'Wulandari',
];
for (const [height, players, game] of [
  [540, 2, 'siji'],
  [600, 2, 'siji'],
  [700, 2, 'siji'],
  [540, 8, 'siji'],
  [600, 8, 'siji'],
  [540, 10, 'siji'],
  [700, 10, 'siji'],
  [540, 2, 'ngitung'],
  [540, 10, 'ngitung'],
  [700, 4, 'ngitung'],
  [540, 2, 'nolak'],
  [540, 10, 'nolak'],
  [700, 4, 'nolak'],
  [540, 2, 'sijido'],
  [540, 4, 'sijido'],
  [700, 3, 'sijido'],
] as const) {
  const siji = game === 'siji';
  test(`every screen of ${game} fits a phone ${height} px tall with ${players} players`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height });
    await page.clock.install();
    await page.goto('/satu-hp');
    for (const [index, name] of allNames.slice(0, players).entries()) {
      if (index >= 2) await page.getByRole('button', { name: strings.setup.addPlayer }).click();
      await page.getByRole('textbox', { name: strings.setup.player(index + 1) }).fill(name);
    }
    await page.getByRole('button', { name: strings.games.names[game], exact: true }).click();
    for (const rule of siji ? (['stack', 'challenge'] as const) : []) {
      const toggle = page.getByRole('switch', { name: strings.houseRules[rule].name });
      if ((await toggle.getAttribute('aria-checked')) === 'false') await toggle.click();
    }
    // The turn timer takes room beside the hint; two players show the table without it.
    if (players > 2) {
      await page.getByRole('button', { name: strings.turnTimers[30] }).click();
    }
    // A 7 then opens the screen that lists every other player, and the hand-over names the team.
    if (players > 2 && (siji || game === 'ngitung')) {
      await page.getByRole('switch', { name: strings.houseRules.teams.name }).click();
    }
    if (players > 2 && siji) {
      await page.getByText(strings.setup.advanced).click();
      await page.getByRole('switch', { name: strings.houseRules.sevenZero.name }).click();
    }
    await page.getByRole('button', { name: strings.setup.start }).click();
    for (let step = 0; step < 150; step++) {
      const result = await takeStep(page);
      if (result === 'finished') break;
      if (result === 'waiting') await page.clock.fastForward(handOverDelay);
      // The screen change settles: one screen in each stage.
      await page.clock.runFor(500);
      await page.waitForFunction(
        () =>
          [...document.querySelectorAll('.stage')].every(
            (stage) => stage.querySelectorAll(':scope > .layer').length === 1,
          ),
        undefined,
        { polling: 100 },
      );
      // The results screen lists every hand, so it is a page that may scroll, not the game.
      const results = page.getByRole('button', {
        name: new RegExp(`^(${strings.results.nextRound}|${strings.results.playAgain})$`),
      });
      if (await results.isVisible()) continue;
      const fit = await page.evaluate(() => {
        const buttons = [...document.querySelectorAll('.stage .layer:last-child button')].filter(
          (button) => button.checkVisibility(),
        );
        const wraps = (button: Element) => {
          const texts = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
          const range = document.createRange();
          while (texts.nextNode()) {
            range.selectNodeContents(texts.currentNode);
            if (new Set([...range.getClientRects()].map(({ top }) => top)).size > 1) return true;
          }
          return false;
        };
        const name = (button: Element) =>
          button.textContent?.trim() || button.getAttribute('aria-label');
        return {
          overflow: document.documentElement.scrollHeight - innerHeight,
          cutOff: buttons
            .filter((button) => button.getBoundingClientRect().bottom > innerHeight + 1)
            .map(name),
          // Every text in a button stays on one line.
          wrapped: buttons.filter(wraps).map(name),
          // The deck's stacked edges show past it on purpose, as the thickness of the pile, and so
          // does the ring at the feet of a pawn that can move.
          spills: buttons
            .filter((button) => !button.matches('.deck, .pawn'))
            .filter(
              (button) =>
                button.scrollHeight > button.clientHeight + 1 ||
                button.scrollWidth > button.clientWidth + 1,
            )
            .map(name),
        };
      });
      expect(fit.spills, `step ${step}`).toEqual([]);
      expect(fit.wrapped, `step ${step}`).toEqual([]);
      const choices = await page.locator('.penalty .option').count();
      if (height > 540 || choices <= 3) {
        expect(fit, `step ${step}`).toEqual({ overflow: 0, cutOff: [], spills: [], wrapped: [] });
      }
    }
  });
}
