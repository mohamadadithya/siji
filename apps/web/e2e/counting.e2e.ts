import { expect, test, type Page } from '@playwright/test';
import { defaultRules, type Card, type GameState } from '@siji/engine';
import { strings } from '../src/strings';
import { handOverDelay } from '../src/transport/local';
import { capture, takeStep } from './player';
import { matchWith, number, resume } from './saved-match';

const text = strings.counting;

// Seat 0's turn, with these cards on the shelf and in their hand.
function counting(shelf: Card[], hand: Card[], change: Partial<GameState> = {}) {
  return matchWith(2, {
    rules: { ...defaultRules, game: 'ngitung' },
    discard: [],
    shelf: shelf.map((card) => ({ card, matched: [] })),
    hands: [hand, [number('other-1', 1), number('other-2', 9)]],
    ...change,
  });
}
const koral = (id: string, value: number): Card => ({ ...number(id, value), color: 'koral' });
const shelfCard = (page: Page, name: string) =>
  page.getByRole('group', { name: text.shelf }).getByRole('button', { name, exact: true });
const handCard = (page: Page, id: string) => page.locator(`[data-card="${id}"]`);

test('two players on one device play Siji Ngitung to the end', async ({ page }) => {
  await page.clock.install();
  await page.goto('/satu-hp');
  const stacking = page.getByRole('switch', { name: strings.houseRules.stack.name });
  await expect(stacking).toBeVisible();
  await page.getByRole('button', { name: strings.games.names.ngitung, exact: true }).click();
  // Its own rules only: no action cards, no WANI!, and so no version for adults.
  await expect(stacking).toHaveCount(0);
  await expect(page.getByText(strings.dareRule.title)).toHaveCount(0);
  await capture(page, 'counting-setup');
  await page.getByRole('button', { name: strings.setup.start }).click();
  for (let step = 0; step < 2_000; step++) {
    const result = await takeStep(page);
    if (result === 'finished') break;
    await page.clock.fastForward(handOverDelay);
  }
  await expect(page.getByRole('button', { name: strings.results.playAgain })).toBeVisible();
  await capture(page, 'counting-results');
});

test('two cards that add up in one color cost the next player a card', async ({ page }) => {
  await resume(
    page,
    counting(
      [koral('seven', 7), number('five', 5)],
      [koral('four', 4), koral('three', 3), number('ten', 10), number('eight', 8)],
    ),
  );
  await handCard(page, 'four').click({ position: { x: 20, y: 40 } });
  await expect(page.getByText(text.pickPartner('Angka 4'))).toBeVisible();
  await expect(handCard(page, 'three')).toHaveAccessibleName(text.partner('Koral 3'));
  await handCard(page, 'three').click({ position: { x: 20, y: 40 } });
  await expect(page.getByText(text.pickTarget('4 + 3 = 7'))).toBeVisible();
  await expect(shelfCard(page, 'Laut 5')).toHaveAttribute('aria-disabled', 'true');
  await shelfCard(page, 'Koral 7').click();

  await expect(shelfCard(page, text.matchedWith('Koral 7', 'Koral 4 dan Koral 3'))).toBeVisible();
  await expect(page.getByText(text.doneBonus(1))).toBeVisible();
  await expect(page.getByText(strings.table.cardCount(3))).toBeVisible();
  // Done takes a moment to listen after it appears.
  const end = page.getByRole('button', { name: text.endTurn, exact: true });
  await expect(async () => {
    if (await end.isVisible()) await end.click();
    await expect(page.getByText(text.putHint(1))).toBeVisible({ timeout: 300 });
  }).toPass();
  await expect(page.getByRole('button', { name: text.put, exact: true })).toBeDisabled();
  await expect(page.getByRole('group', { name: text.shelf }).getByRole('button')).toHaveCount(2);
  await handCard(page, 'eight').click();
  await page.getByRole('button', { name: text.put, exact: true }).click();
  await expect(shelfCard(page, 'Laut 8')).toBeVisible();

  await expect(page.getByText(strings.passDevice.lastMatches('Adit', 2, 1))).toBeVisible({
    timeout: 6_000,
  });
  await capture(page, 'counting-hand-over');
});

test('a whole turn of Siji Ngitung works from the keyboard', async ({ page }) => {
  await resume(
    page,
    counting(
      [number('seven', 7), number('nine', 9)],
      [koral('four', 4), koral('three', 3), number('two', 2)],
    ),
  );
  await expect(handCard(page, 'four')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(handCard(page, 'four')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(handCard(page, 'three')).toHaveAttribute('aria-pressed', 'true');
  // The second card on the shelf does not fit, the first does.
  await page.keyboard.press('2');
  await expect(handCard(page, 'four')).toBeVisible();
  await page.keyboard.press('1');
  await expect(handCard(page, 'four')).toHaveCount(0);
  await page.keyboard.press('s');
  await expect(page.getByText(strings.table.call, { exact: true }).first()).toBeVisible();
  await expect(async () => {
    await page.keyboard.press('d');
    await expect(page.getByText(strings.table.turnOf('Rani'), { exact: true })).toBeVisible({
      timeout: 300,
    });
  }).toPass();
});

test('tapping Draw twice does not end the turn', async ({ page }) => {
  await resume(page, counting([number('seven', 7), number('nine', 9)], [number('ten', 10)]));
  await page.getByRole('button', { name: strings.table.draw, exact: true }).dblclick();
  await expect(page.getByRole('button', { name: text.endTurn, exact: true })).toBeVisible();
  await expect(page.getByText(text.putHint(1))).toHaveCount(0);
});

test('two browsers finish Siji Ngitung online while someone watches', async ({ browser }) => {
  const open = async () =>
    (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const [adit, rani, budi] = await Promise.all([open(), open(), open()]);
  await adit.goto('/buat-room');
  await adit.getByRole('textbox', { name: strings.createRoom.names }).fill('Adit');
  await adit.getByRole('button', { name: strings.games.names.ngitung, exact: true }).click();
  await adit.getByRole('button', { name: strings.createRoom.start }).click();
  await expect(adit.getByText(strings.lobby.autoStart)).toBeVisible();
  await expect(adit.locator('.rules').getByText(strings.rulesSummary.counting)).toBeVisible();
  await budi.goto(adit.url());
  await budi.getByRole('button', { name: strings.joinRoom.watch }).click();
  await expect(budi.getByText(strings.watch.waiting)).toBeVisible();
  await rani.goto(adit.url());
  await rani.getByRole('textbox').fill('Rani');
  await rani.getByRole('button', { name: strings.joinRoom.start }).click();

  const shelf = budi.getByRole('group', { name: text.shelf });
  await expect(shelf.getByRole('img').first()).toBeVisible();
  await expect(shelf.getByRole('button')).toHaveCount(0);
  await capture(budi, 'counting-watch');
  for (let round = 0; round < 20_000; round++) {
    const results = await Promise.all([takeStep(adit), takeStep(rani)]);
    if (results.includes('finished')) break;
    if (!results.includes('acted')) await adit.waitForTimeout(50);
  }
  for (const page of [adit, rani]) {
    await expect(page.getByRole('button', { name: strings.results.playAgain })).toBeVisible();
  }
  await expect(budi.getByText(/juaranya!$/)).toBeVisible();
});

test('the guide explains the game that is on, and both games from home', async ({ page }) => {
  const { intro, counting: guide } = strings.howToPlay;
  await resume(page, counting([number('seven', 7)], [number('four', 4), number('six', 6)]));
  await page.getByRole('button', { name: strings.table.openMenu }).click();
  await page.getByRole('button', { name: strings.menu.howToPlay }).click();
  await expect(page.getByText(guide.intro)).toBeVisible();
  await expect(page.getByRole('group', { name: strings.games.title })).toHaveCount(0);

  await page.goto('/cara-main');
  await expect(page.getByText(intro)).toBeVisible();
  await page.getByRole('button', { name: strings.games.names.ngitung, exact: true }).click();
  await expect(page.getByText(guide.intro)).toBeVisible();
  await expect(page.getByText(strings.dareRule.title)).toHaveCount(0);
  await capture(page, 'counting-guide');
});
