import { expect, test, type Page } from '@playwright/test';
import { defaultRules, type Card } from '@siji/engine';
import { strings } from '../src/strings';
import { capture } from './player';
import { matchWith, resume } from './saved-match';

const text = strings.adult;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const adultSwitch = (page: Page) => page.getByRole('switch', { name: text.name });
const night = /\bnight\b/;

async function turnOn(page: Page) {
  await adultSwitch(page).click();
  await capture(page, 'adult-confirm');
  await button(page, text.confirm).click();
  await expect(adultSwitch(page)).toHaveAttribute('aria-checked', 'true');
}

test('a room for adults asks everyone for their age, players and spectators', async ({
  browser,
}) => {
  const open = async () => (await browser.newContext()).newPage();
  const adit = await open();
  await adit.goto('/buat-room');
  await expect(button(adit, strings.dareRule.choices.off)).toBeVisible();
  await expect(adultSwitch(adit)).toBeHidden();
  await button(adit, strings.dareRule.choices.together).click();
  await adultSwitch(adit).click();
  await button(adit, text.cancel).click();
  await expect(adultSwitch(adit)).toHaveAttribute('aria-checked', 'false');
  await expect(adit.locator('html')).not.toHaveClass(night);
  await turnOn(adit);
  await expect(adit.locator('html')).toHaveClass(night);
  // Without WANI! cards there is no version for adults, and it stays off once they are back.
  await button(adit, strings.dareRule.choices.off).click();
  await expect(adultSwitch(adit)).toBeHidden();
  await expect(adit.locator('html')).not.toHaveClass(night);
  await button(adit, strings.dareRule.choices.together).click();
  await turnOn(adit);
  await button(adit, strings.createRoom.people(3)).click();
  await capture(adit, 'adult-setup-top');
  await adultSwitch(adit).scrollIntoViewIfNeeded();
  await capture(adit, 'adult-setup');
  await button(adit, strings.createRoom.start).click();
  await expect(adit).toHaveURL(/\/room\/\w{5}$/);
  await expect(adit.locator('.rules').getByText(strings.rulesSummary.adult)).toBeVisible();

  const rani = await open();
  await rani.goto(adit.url());
  await rani.getByRole('textbox').fill('Rani');
  await button(rani, strings.joinRoom.start).click();
  await expect(rani.getByText(text.roomTitle)).toBeVisible();
  await expect(rani.getByRole('textbox')).toHaveValue('Rani');
  await capture(rani, 'adult-join');
  await button(rani, text.join).click();
  await expect(rani.getByText(strings.lobby.waitForHost('Pemain 1'))).toBeVisible();
  await rani.waitForTimeout(400);
  await capture(rani, 'adult-lobby');
  // Coming back needs no second answer.
  await rani.reload();
  await expect(rani.getByText(strings.lobby.waitForHost('Pemain 1'))).toBeVisible();

  const sari = await open();
  await sari.goto(`${adit.url()}/tonton`);
  await button(sari, text.watch).click();
  await expect(sari.getByText(strings.watch.waiting)).toBeVisible();
  await sari.waitForTimeout(400);
  await capture(sari, 'adult-watch');
  await sari.reload();
  await expect(sari.getByText(strings.watch.waiting)).toBeVisible();
});

test('a match for adults on one device has its own challenges, at the night market', async ({
  page,
}) => {
  const rules = { ...defaultRules, dare: 'together' as const, adult: true };
  const { hands } = matchWith(4, {}).state;
  const wani: Card = { id: 'dare-a', color: null, face: { kind: 'dare' } };
  hands[0] = [wani, ...(hands[0] ?? [])];
  await resume(page, matchWith(4, { hands, rules }));
  const card = page.getByRole('button', { name: strings.cards.faces.dare });
  await expect(card).toBeVisible();
  await expect(page.locator('html')).toHaveClass(night);
  await page.waitForTimeout(400);
  await capture(page, 'adult-table');
  // The first tap lets the music start: the tune of the night market.
  const tune = page.waitForResponse(/\/game-night-[^/]*\.(ogg|mp3)$/);
  await card.click({ position: { x: 20, y: 40 } });
  expect((await tune).ok()).toBe(true);
  await card.click({ position: { x: 20, y: 40 } });
  await page.waitForTimeout(400);
  await capture(page, 'adult-color');
  await button(page, strings.colors.laut).click();
  await button(page, strings.passDevice.reveal).click();
  await expect(page.locator('.paper')).toBeVisible();
  expect(text.challenges).toContain(await page.locator('.paper p').innerText());
  await page.waitForTimeout(400);
  await capture(page, 'adult-dared');
});

test('the punishments of a match for adults are its own', async ({ page }) => {
  const rules = { ...defaultRules, punishment: true, adult: true };
  const { hands } = matchWith(3, {}).state;
  hands[0] = [{ id: 'last', color: 'koral', face: { kind: 'number', value: 1 } }];
  await resume(page, matchWith(3, { hands, rules }));
  const card = page.getByRole('group', { name: strings.table.yourHand }).getByRole('button');
  await card.click({ position: { x: 20, y: 40 } });
  await card.click({ position: { x: 20, y: 40 } });
  // The two others tie for the last place, with a card each.
  await button(page, strings.punishment.kinds.honest).first().click();
  const paper = page.locator('.card.honest p');
  await expect(paper).toBeVisible();
  expect(text.punishments.honest).toContain(await paper.innerText());
  await page.waitForTimeout(800);
  await capture(page, 'adult-results');
});
