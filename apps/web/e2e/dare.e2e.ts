import { expect, test, type Page } from '@playwright/test';
import { dareChallenges, defaultRules, duelChallenges, type Card, type Seat } from '@siji/engine';
import { strings } from '../src/strings';
import { capture } from './player';
import { matchWith, resume } from './saved-match';

const text = strings.dare;
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const rules = { ...defaultRules, dare: 'together' as const };

// Four players around one phone. Adit dares Rani, who accepts.
async function dareRani(page: Page) {
  const { hands } = matchWith(4, {}).state;
  const wani: Card = { id: 'dare-a', color: null, face: { kind: 'dare' } };
  hands[0] = [wani, ...(hands[0] ?? [])];
  await resume(page, matchWith(4, { hands, rules }));
  await capture(page, 'dare-card');
  const card = button(page, strings.cards.faces.dare);
  await card.click({ position: { x: 20, y: 40 } });
  await card.click({ position: { x: 20, y: 40 } });
  await button(page, strings.colors.koral).click();
  await button(page, strings.passDevice.reveal).click();
  await expect(page.getByRole('heading', { name: text.daredYou('Adit') })).toBeVisible();
  await capture(page, 'dare-dared');
  await button(page, text.accept).click();
  await expect(page.getByRole('heading', { name: text.watchThem('Rani') })).toBeVisible();
  await capture(page, 'dare-judging');
}

// The buttons ignore the first moment, against a double tap on the one before.
async function vote(page: Page, name: string, heading: string) {
  await expect(async () => {
    await button(page, name).click({ timeout: 500 });
    await expect(page.getByRole('heading', { name: heading })).toBeVisible({ timeout: 300 });
  }).toPass();
}

test('a dare that succeeds: the hand stays hidden until its owner asks, then one card goes', async ({
  page,
}) => {
  await dareRani(page);
  await vote(page, text.success, text.won('Rani'));
  await expect(page.getByRole('group', { name: strings.table.yourHand })).toHaveCount(0);
  await button(page, text.showHand).click();
  await button(page, 'Laut 3').click();
  await capture(page, 'dare-reward');
  await button(page, text.drop('Laut 3')).click();
  await expect(
    page.getByRole('heading', { name: strings.passDevice.turnOf('Budi') }),
  ).toBeVisible();
});

test('a dare that fails: the verdict shows without the hand, then the phone moves on', async ({
  page,
}) => {
  await dareRani(page);
  await vote(page, text.fail, text.failed('Rani'));
  await expect(page.getByRole('group', { name: strings.table.yourHand })).toHaveCount(0);
  await capture(page, 'dare-failed');
  await button(page, strings.passDevice.reveal).click();
  await expect(page.getByText('7 kartu').first()).toBeVisible();
});

test('a refused dare costs two cards, and the menu can be opened meanwhile', async ({ page }) => {
  const dare = { challenge: 0, from: 1 as Seat, votes: [null, null, null, null] };
  await resume(page, matchWith(4, { rules, phase: 'dared', dare }));
  await button(page, strings.table.openMenu).click();
  await button(page, strings.menu.resume).click();
  await button(page, text.refuse).click();
  await expect(
    page.getByRole('heading', { name: strings.passDevice.turnOf('Rani') }),
  ).toBeVisible();
});

test('two players get a challenge of their own, judged by the one who dares', async ({ page }) => {
  const { hands } = matchWith(2, {}).state;
  const wani: Card = { id: 'dare-a', color: null, face: { kind: 'dare' } };
  hands[0] = [wani, ...(hands[0] ?? [])];
  await resume(page, matchWith(2, { hands, rules }));
  const card = button(page, strings.cards.faces.dare);
  await card.click({ position: { x: 20, y: 40 } });
  await card.click({ position: { x: 20, y: 40 } });
  await button(page, strings.colors.koral).click();
  await button(page, strings.passDevice.reveal).click();
  await expect(page.getByRole('heading', { name: text.daredYou('Adit') })).toBeVisible();
  const paper = await page.locator('.paper p').innerText();
  expect(text.challenges.slice(dareChallenges, dareChallenges + duelChallenges)).toContain(paper);
  await button(page, text.accept).click();
  await expect(page.getByText(text.challengerJudges('Adit'))).toBeVisible();
  await capture(page, 'dare-two');
  await vote(page, text.fail, text.failed('Rani'));
  await expect(
    page.getByRole('heading', { name: strings.passDevice.turnOf('Adit') }),
  ).toBeVisible();
});
