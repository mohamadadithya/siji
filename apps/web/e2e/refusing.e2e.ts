import { expect, test, type Page } from '@playwright/test';
import { defaultRules, type Card, type GameState } from '@siji/engine';
import { strings } from '../src/strings';
import { capture, takeStep } from './player';
import { matchWith, number, resume } from './saved-match';

const text = strings.refusing;
const koral = (id: string, value: number): Card => ({ ...number(id, value), color: 'koral' });

// Seat 0 has Laut 4 and 5, with Laut 6 (2 teas) and Koral 9 on the plates.
function refusing(change: Partial<GameState> = {}, players = 3) {
  const seats = Array.from({ length: players }, (_, seat) => seat);
  return matchWith(players, {
    rules: { ...defaultRules, game: 'nolak' },
    discard: [],
    hands: seats.map(() => []),
    drawPile: [koral('one', 1), koral('two', 2), koral('three', 3)],
    plates: [
      { card: number('six', 6), tea: 2 },
      { card: koral('nine', 9), tea: 0 },
    ],
    taken: seats.map((seat) => (seat === 0 ? [number('four', 4), number('five', 5)] : [])),
    tea: seats.map(() => 7),
    shouted: seats.map(() => false),
    ...change,
  });
}
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const turn = (page: Page, name: string) =>
  page.getByText(strings.table.turnOf(name), { exact: true });

test('a round of Siji Nolak on one device, without handing the phone over', async ({ page }) => {
  await page.clock.install();
  await page.goto('/satu-hp');
  await button(page, strings.games.names.nolak).click();
  // Its own rules only.
  await expect(page.getByText(strings.dareRule.title)).toHaveCount(0);
  await expect(page.getByText(strings.setup.advanced)).toHaveCount(0);
  await expect(button(page, strings.matchLengths.points)).toHaveCount(0);
  await capture(page, 'refusing-setup');
  await button(page, strings.setup.start).click();
  for (let step = 0; step < 300; step++) {
    if ((await takeStep(page)) === 'finished') break;
    await expect(button(page, strings.passDevice.reveal)).toHaveCount(0);
    await page.clock.fastForward(500);
  }
  await expect(button(page, strings.results.playAgain)).toBeVisible();
  await expect(page.getByText(/^Kartu \d+, dikurangi \d+ teh/)).toHaveCount(2);
  await page.clock.runFor(2_000);
  await capture(page, 'refusing-results');
});

test('a plate tells what it does to the player, and "Siji!" makes the next one take', async ({
  page,
}) => {
  await resume(page, refusing());
  await expect(turn(page, 'Adit')).toBeVisible();
  await expect(button(page, text.takePlate('Laut 6', 2, '−2'))).toBeVisible();
  await expect(button(page, text.takePlate('Koral 9', 0, '+9'))).toBeVisible();
  await capture(page, 'refusing-choice');

  await expect(async () => {
    const shout = button(page, strings.table.call);
    if (await turn(page, 'Adit').isVisible()) await shout.click({ timeout: 300 });
    await expect(turn(page, 'Rani')).toBeVisible({ timeout: 300 });
  }).toPass();
  await expect(page.getByText(text.forcedAnswer)).toBeVisible();
  for (const card of ['Laut 6', 'Koral 9']) {
    await expect(button(page, text.refusePlate(card))).toBeDisabled();
  }
  await capture(page, 'refusing-forced');

  await button(page, text.everyone).click();
  const list = page.getByRole('dialog', { name: text.everyone });
  await expect(list.getByRole('heading')).toHaveText(['Adit', 'Rani', 'Budi']);
  await expect(list.getByRole('img', { name: 'Laut 4' })).toBeVisible();
  await capture(page, 'refusing-everyone');
  await list.getByRole('button', { name: text.close }).click();
});

test('tapping twice does not move for the next player', async ({ page }) => {
  await resume(page, refusing());
  await expect(turn(page, 'Adit')).toBeVisible();
  await page.waitForTimeout(600);
  await button(page, text.refusePlate('Koral 9')).dblclick();
  await expect(turn(page, 'Rani')).toBeVisible();
  await page.waitForTimeout(300);
  await expect(turn(page, 'Rani')).toBeVisible();
  await expect(page.getByText(text.tea(1), { exact: true })).toBeVisible();
});

test('a turn of Siji Nolak works from the keyboard', async ({ page }) => {
  await resume(page, refusing());
  await expect(turn(page, 'Adit')).toBeVisible();
  for (const [key, next] of [
    ['w', 'Rani'],
    ['1', 'Budi'],
    ['s', 'Adit'],
  ] as const) {
    await page.waitForTimeout(500);
    await page.keyboard.press(key);
    await expect(turn(page, next)).toBeVisible();
  }
  await expect(page.getByText(text.forcedAnswer)).toBeVisible();
});

test('two browsers finish Siji Nolak online while someone watches', async ({ browser }) => {
  const open = async () =>
    (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const [adit, rani, budi] = await Promise.all([open(), open(), open()]);
  await adit.goto('/buat-room');
  await adit.getByRole('textbox', { name: strings.createRoom.names }).fill('Adit');
  await button(adit, strings.games.names.nolak).click();
  await button(adit, strings.createRoom.start).click();
  await expect(adit.getByText(strings.lobby.autoStart)).toBeVisible();
  await budi.goto(adit.url());
  await button(budi, strings.joinRoom.watch).click();
  await expect(budi.getByText(strings.watch.waiting)).toBeVisible();
  await rani.goto(adit.url());
  await rani.getByRole('textbox').fill('Rani');
  await button(rani, strings.joinRoom.start).click();

  await expect(budi.getByRole('group', { name: text.plates })).toBeVisible();
  await expect(budi.getByRole('button', { name: text.take })).toHaveCount(0);
  for (let round = 0; round < 2_000; round++) {
    const results = await Promise.all([takeStep(adit), takeStep(rani)]);
    if (round === 30) {
      await capture(budi, 'refusing-watch');
      await capture(adit, 'refusing-online');
    }
    if (results.includes('finished')) break;
    await adit.waitForTimeout(100);
  }
  for (const page of [adit, rani]) {
    await expect(button(page, strings.results.playAgain)).toBeVisible();
  }
  await expect(budi.getByText(/juaranya!$/)).toBeVisible();
});

test('the example match in the guide plays by itself, and can be paused and stepped', async ({
  page,
}) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/cara-main');
  const { demo } = strings.howToPlay;
  const caption = (game: keyof typeof demo.captions, scene: number) =>
    page.getByText(demo.captions[game].at(scene) ?? '', { exact: true });
  await expect(caption('siji', 0)).toBeVisible();
  await page.clock.runFor(10_000);
  await expect(caption('siji', 0)).toBeHidden();
  await button(page, demo.pause).click();
  await button(page, strings.games.names.ngitung).click();
  await expect(caption('ngitung', 0)).toBeVisible();
  for (let scene = 1; scene < demo.captions.ngitung.length; scene++) {
    await button(page, demo.next).click();
    await expect(caption('ngitung', scene)).toBeVisible();
  }
  await expect(button(page, demo.next)).toBeDisabled();
  await page.clock.runFor(20_000);
  await expect(caption('ngitung', -1)).toBeVisible();
  await button(page, demo.again).click();
  await expect(caption('ngitung', 0)).toBeVisible();
});

test('the guide explains Siji Nolak', async ({ page }) => {
  await page.goto('/cara-main');
  await button(page, strings.games.names.nolak).click();
  await expect(page.getByText(strings.howToPlay.refusing.intro)).toBeVisible();
  await expect(page.getByRole('heading', { name: strings.howToPlay.call.title })).toHaveCount(0);
  await capture(page, 'refusing-guide');
});
