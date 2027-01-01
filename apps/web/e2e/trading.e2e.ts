import { expect, test, type Page } from '@playwright/test';
import {
  apply,
  createGame,
  defaultRules,
  type GameState,
  type Market,
  type Seat,
} from '@siji/engine';
import { strings } from '../src/strings';
import { capture, takeStep } from './player';
import { resume } from './saved-match';

const text = strings.trading;
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true });

// Three players halfway: Adit and Rani each hold a property that completes a pair for the other.
function trading(phase: GameState['phase'], change: Partial<Market> = {}, turn: Seat = 0) {
  const names = ['Adit', 'Rani', 'Budi'];
  const rules = { ...defaultRules, game: 'juragan' } as const;
  const dealt = apply(createGame(rules, [1, 2, 3, 4], 3), 0, { type: 'nextRound' });
  if (!dealt.ok || !dealt.state.market) throw new Error('no market');
  const owners: Record<number, [Seat, number]> = {
    0: [0, 1],
    1: [0, 2],
    4: [0, 0],
    8: [1, 0],
    5: [1, 0],
    12: [2, 3],
    15: [2, 1],
    9: [0, 0],
    16: [0, 0],
    18: [1, 0],
  };
  const market: Market = {
    ...dealt.state.market,
    lap: 7,
    cells: [22, 16, 22],
    coins: [95, 31, 12],
    properties: dealt.state.market.properties.map((property, index) => {
      const [owner, level] = owners[index] ?? [null, 0];
      return owner === null ? property : { owner, level };
    }),
    ...change,
  };
  const state: GameState = { ...dealt.state, phase, turn, market };
  return { names, state, shownSeat: turn };
}

test('a match of Siji Juragan on one device, without handing the phone over', async ({ page }) => {
  await page.clock.install();
  await page.goto('/satu-hp');
  await button(page, strings.games.names.juragan).click();
  // Its own rules only.
  await expect(page.getByText(strings.setup.advanced)).toHaveCount(0);
  await expect(button(page, strings.matchLengths.bestOf3)).toHaveCount(0);
  await expect(button(page, strings.setup.laps(15))).toHaveAttribute('aria-pressed', 'true');
  await button(page, strings.setup.laps(10)).click();
  // Only a room starts with a turn timer.
  await expect(button(page, strings.turnTimers[0])).toHaveAttribute('aria-pressed', 'true');
  await capture(page, 'trading-setup');
  await button(page, strings.setup.start).click();
  let finished = false;
  for (let step = 0; step < 600 && !finished; step++) {
    finished = (await takeStep(page)) === 'finished';
    await expect(button(page, strings.passDevice.reveal)).toHaveCount(0);
    await page.clock.runFor(1_000);
    if (step === 30) await capture(page, 'trading-midway');
  }
  expect(finished).toBe(true);
  await page.clock.runFor(2_000);
  await capture(page, 'trading-results');
});

test('a room with Siji Juragan starts with a turn timer', async ({ page }) => {
  await page.goto('/buat-room');
  await button(page, strings.games.names.juragan).click();
  await expect(button(page, strings.turnTimers[30])).toHaveAttribute('aria-pressed', 'true');
});

test('a swap shows what it means for both, and the other player answers it', async ({ page }) => {
  await resume(page, trading('closing'));
  await button(page, text.swap).click();
  await capture(page, 'trading-swap-give');
  await button(page, /^Pontianak, /).click();
  await capture(page, 'trading-swap-take');
  await button(page, /^Ambon, /).click();
  await expect(page.getByText(text.settles('Adit', 4))).toBeVisible();
  await expect(page.getByText(text.rentChange('Rani', 14, 19))).toBeVisible();
  await capture(page, 'trading-swap-terms');
  // A tap right after a change counts as the second of a double tap.
  await page.waitForTimeout(500);
  await button(page, text.offer).click();
  await expect(page.getByText(strings.table.turnOf('Rani'), { exact: true })).toBeVisible();
  await page.waitForTimeout(500);
  await capture(page, 'trading-offer');
  await button(page, text.accept).click();
  await expect(button(page, /^Pontianak, Punya Rani/)).toBeVisible();

  await button(page, strings.table.openMenu).click();
  await button(page, text.ledger.title).click();
  const ledger = page.getByRole('dialog', { name: text.ledger.title });
  await expect(ledger.getByText('Adit → Rani')).toBeVisible();
  await capture(page, 'trading-ledger');
});

test('a certificate shows what every stage of a city costs and brings in', async ({ page }) => {
  const words = text.certificate;
  await resume(page, trading('rent'));
  // It pops up at the property to decide about.
  const rented = page.getByRole('dialog', { name: words.title('Magelang') });
  await expect(rented.getByText('Candi Borobudur')).toBeVisible();
  await expect(rented.locator('[aria-current]')).toHaveText(/Landmark\s*Rp2,7\s*M\s*Rp7\s*M/);
  await capture(page, 'trading-certificate');
  await button(page, text.close).click();
  await expect(rented).toHaveCount(0);
  // Closed, the decision is still there.
  await expect(button(page, /^Bayar /)).toBeVisible();
  for (const [name, rent] of [
    ['Stasiun KRL', text.coins(12)],
    ['Pembangkit listrik', words.diceRent(2)],
  ] as const) {
    await button(page, new RegExp(`^${name}, `)).click();
    const dialog = page.getByRole('dialog', { name: words.title(name) });
    await expect(dialog.getByRole('row').last()).toContainText(rent);
    await capture(page, `trading-certificate-${rent === text.coins(12) ? 'station' : 'power'}`);
    await dialog.getByRole('button', { name: text.close }).last().click();
  }
});

// The second tap of a double tap would otherwise answer the next question.
test('a double tap on the dice decides nothing', async ({ page }) => {
  await resume(page, trading('turn', { cells: [20, 16, 22] }));
  const roll = button(page, strings.racing.roll);
  await page.waitForTimeout(500);
  const box = await roll.boundingBox();
  if (!box) throw new Error('no dice');
  const middle = [box.x + box.width / 2, box.y + box.height / 2] as const;
  await page.mouse.dblclick(...middle);
  await expect(roll).toHaveCount(0);
  const ledger = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('siji:local-match') ?? '').state.market);
  const { ledger: payments } = (await ledger()) as Market;
  expect(payments.filter(({ reason }) => reason === 'purchase')).toEqual([]);
});

test('the pawn walks before there is anything to decide, and the coins wait for it', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // Every roll from here passes the gate.
  await resume(page, trading('turn', { cells: [27, 16, 22] }));
  const coins = page.locator('[data-seat="0"] .player-count');
  await expect(coins).toHaveText(text.head(95));
  await page.waitForTimeout(500);
  await button(page, strings.racing.roll).click();
  await expect(page.getByRole('img', { name: strings.racing.rolling })).toBeVisible();
  await expect(coins).toHaveText(text.head(95));
  await expect(page.locator('.pawn.walking')).toHaveCount(1);
  await capture(page, 'trading-walking');
  await expect(page.locator('.pawn.walking')).toHaveCount(0);
  await expect(coins).not.toHaveText(text.head(95));
  await expect(page.locator('[data-seat="0"] .gain')).toBeVisible();
  await capture(page, 'trading-arrived');
});

test('the guide and the example match of Siji Juragan', async ({ page }) => {
  const { demo, trading: guide, call } = strings.howToPlay;
  await page.goto('/cara-main');
  await button(page, strings.games.names.juragan).click();
  await expect(page.getByText(guide.intro)).toBeVisible();
  await expect(page.getByRole('heading', { name: call.title })).toHaveCount(0);
  await capture(page, 'trading-guide');
  for (const [scene, caption] of demo.captions.juragan.entries()) {
    if (scene > 0) await button(page, demo.next).click();
    await expect(page.getByText(caption, { exact: true })).toBeVisible();
    await capture(page, `trading-demo-${scene}`);
  }
  await expect(button(page, demo.next)).toBeDisabled();
  await expect(page.locator('.demo .won')).toBeVisible();
  await expect(page.locator('.demo .stage button:enabled')).toHaveCount(0);
});

const offer = { from: 0 as Seat, give: 4, take: 8, due: 4 };
const states = {
  turn: () => trading('turn', { jailed: [2, 0, 0], cells: [7, 7, 7] }),
  buy: () => trading('buy', { cells: [24, 16, 22] }),
  rent: () => trading('rent', { cells: [22, 16, 22] }),
  debt: () => trading('debt', { coins: [3, 31, 12], debt: { amount: 60, to: 2, reason: 'rent' } }),
  closing: () => trading('closing'),
  offer: () => trading('offer', { offer }, 1),
};
for (const [width, height] of [
  [320, 568],
  [360, 640],
  [390, 844],
  [1280, 800],
] as const) {
  test(`every decision fits in the board at ${width} x ${height}`, async ({ browser }) => {
    for (const [name, match] of Object.entries(states)) {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
      await resume(page, match());
      const board = page.getByRole('group', { name: text.board });
      await expect(board).toBeVisible();
      await capture(page, `trading-${name}-${width}`);
      const spill = await page.evaluate(() => {
        const middle = document.querySelector('.middle .middle');
        if (!middle) return null;
        const { scrollWidth, clientWidth } = document.documentElement;
        return {
          down: middle.scrollHeight - middle.clientHeight,
          aside: scrollWidth - clientWidth,
          page: document.documentElement.scrollHeight - innerHeight,
        };
      });
      expect.soft(spill, `${name} at ${width}`).toEqual({ down: 0, aside: 0, page: 0 });
      await page.close();
    }
  });
}

test('two browsers finish Siji Juragan online while someone watches', async ({ browser }) => {
  const open = async () =>
    (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const [adit, rani, budi] = await Promise.all([open(), open(), open()]);
  await adit.goto('/buat-room');
  await adit.getByRole('textbox', { name: strings.createRoom.names }).fill('Adit');
  await button(adit, strings.games.names.juragan).click();
  await button(adit, strings.setup.laps(10)).click();
  await button(adit, strings.createRoom.start).click();
  await expect(adit.getByText(strings.lobby.autoStart)).toBeVisible();
  await budi.goto(adit.url());
  await button(budi, strings.joinRoom.watch).click();
  await expect(budi.getByText(strings.watch.waiting)).toBeVisible();
  await rani.goto(adit.url());
  await rani.getByRole('textbox').fill('Rani');
  await button(rani, strings.joinRoom.start).click();

  await expect(budi.getByRole('group', { name: text.board })).toBeVisible();
  for (let round = 0; round < 1_500; round++) {
    const results = await Promise.all([takeStep(adit), takeStep(rani)]);
    if (round === 60) {
      await capture(budi, 'trading-watch');
      await capture(adit, 'trading-online');
    }
    // An owner shows by the initial of their name, also to themselves.
    if (round === 60) await expect(adit.locator('.owner.seat-0').first()).toHaveText('A');
    if (results.includes('finished')) break;
    await adit.waitForTimeout(100);
  }
  for (const page of [adit, rani]) {
    await expect(button(page, strings.results.playAgain)).toBeVisible();
  }
  await expect(budi.getByText(/juaranya!$/)).toBeVisible();
});
