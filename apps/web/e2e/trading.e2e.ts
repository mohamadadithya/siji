import { expect, test, type Page } from './test';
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
    20: [1, 0],
  };
  const market: Market = {
    ...dealt.state.market,
    lap: 7,
    cells: [25, 18, 25],
    coins: [95, 31, 12],
    properties: dealt.state.market.properties.map((_, index) => {
      const [owner, level] = owners[index] ?? [null, 0];
      return { owner, level, pawned: false };
    }),
    ...change,
  };
  const state: GameState = { ...dealt.state, phase, turn, market };
  return { names, state, shownSeat: turn };
}

// The middle of the board: how far the text or a card sticks out, and whether the lap, the dice and
// the text follow each other, with the dice in the middle.
const middleOf = (page: Page) =>
  page.evaluate(() => {
    const below = document.querySelector('.middle .below');
    if (!below) return { spill: 0, isInOrder: true }; // a swap
    const center = below.parentElement;
    const parts = [...(center?.querySelectorAll(':scope > :is(.lap, .dice, .below)') ?? [])];
    const boxes = parts.map((part) => part.getBoundingClientRect());
    const isInOrder = boxes.every(({ top }, index) => {
      const gap = top - (boxes[index - 1]?.bottom ?? top);
      return gap >= 0 && gap < 12;
    });
    const card = center?.querySelector<HTMLElement>('.card')?.offsetHeight ?? 0;
    const spill = Math.max(
      below.scrollHeight - below.clientHeight,
      card - (center?.clientHeight ?? 0),
      0,
    );
    return { spill, isInOrder };
  });

test('a match of Siji Juragan on one device, without handing the phone over', async ({ page }) => {
  await page.clock.install();
  await page.goto('/satu-hp');
  await button(page, strings.games.names.juragan).click();
  // Its own rules only.
  await expect(page.getByText(strings.setup.advanced)).toHaveCount(0);
  await expect(button(page, strings.matchLengths.bestOf3)).toHaveCount(0);
  await expect(page.getByText(strings.setup.matchLength)).toHaveCount(0);
  // Only a room starts with a turn timer.
  await expect(button(page, strings.turnTimers[0])).toHaveAttribute('aria-pressed', 'true');
  await capture(page, 'trading-setup');
  await button(page, strings.setup.start).click();
  let finished = false;
  for (let step = 0; step < 4_000 && !finished; step++) {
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

test('a button leads to every city to build in', async ({ page }) => {
  await resume(page, trading('closing'));
  await page.waitForTimeout(500);
  await button(page, text.buildButton).click();
  const dialog = page.getByRole('dialog', { name: text.buildTitle });
  await expect(dialog.getByRole('listitem')).toHaveCount(4);
  await capture(page, 'trading-build');
  await dialog.getByRole('button', { name: /^Pontianak/ }).click();
  await expect(dialog).toHaveCount(0);
  await expect(button(page, /^Pontianak, Punya Adit, ada rumah/)).toBeVisible();
});

test('a bankrupt player hands everything to the owner, and watches the rest', async ({ page }) => {
  await page.clock.install();
  const match = trading('rent', { coins: [1, 31, 12], loans: [20, 0, 0], jailed: [0, 0, 0] });
  const { market } = match.state;
  if (!market) throw new Error('no market');
  const pawned = market.properties.map((one) => (one.owner === 0 ? { ...one, pawned: true } : one));
  // On Ambon, which is Rani's.
  const state = { ...match.state, market: { ...market, properties: pawned, cells: [17, 18, 25] } };
  await resume(page, { ...match, state, bots: 'easy' });
  await page.clock.runFor(1_000);
  await button(page, /^Bayar /).click();
  await page.clock.runFor(300);
  await expect(page.getByText(text.hints.bankrupt)).toBeVisible();
  await expect(page.getByText(text.news.inherited('Rani')).first()).toBeVisible();
  await expect(button(page, /^Pontianak, .*Rani/)).toBeVisible();
  await expect(button(page, text.bank.name)).toHaveCount(0);
  await capture(page, 'trading-bankrupt');
  for (let step = 0; step < 2_000; step++) {
    if (await button(page, strings.results.playAgain).isVisible()) break;
    await page.clock.runFor(2_000);
  }
  await page.clock.runFor(2_000);
  const own = page.getByRole('listitem').filter({ hasText: 'Adit' });
  await expect(own.getByText(text.bankrupt, { exact: true })).toBeVisible();
  await capture(page, 'trading-bankrupt-results');
});

test('players without a name are told apart by their number', async ({ page }) => {
  const names = [1, 2, 3].map(strings.setup.player);
  await resume(page, { ...trading('turn'), names });
  await expect(page.locator('.owner.seat-0').first()).toHaveText('1');
  await expect(page.locator('.owner.seat-1').first()).toHaveText('2');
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
    ['Stasiun KRL', text.coins(24)],
    ['Pembangkit listrik', words.diceRent(2)],
  ] as const) {
    await button(page, new RegExp(`^${name}, `)).click();
    const dialog = page.getByRole('dialog', { name: words.title(name) });
    await expect(dialog.getByRole('row').last()).toContainText(rent);
    await capture(page, `trading-certificate-${rent === text.coins(24) ? 'station' : 'power'}`);
    await dialog.getByRole('button', { name: text.close }).last().click();
  }
});

test('the bank lends on a certificate, and gives it back', async ({ page }) => {
  const { bank, certificate } = text;
  await resume(page, trading('turn'));
  await page.waitForTimeout(500);
  await button(page, bank.name).click();
  const dialog = page.getByRole('dialog', { name: bank.title });
  await expect(dialog.getByText(bank.certificates(5))).toBeVisible();
  await capture(page, 'trading-bank');
  const tap = async (label: string | undefined) => {
    await page.waitForTimeout(500);
    await dialog.getByRole('button', { name: label }).first().click();
  };
  await tap(text.borrow(10)[0]);
  await expect(dialog.getByText(bank.installment)).toBeVisible();
  // Banda Aceh with a house: 6 and 3.
  await tap(text.pawn(4)[0]);
  await expect(dialog.getByText(certificate.pawned)).toBeVisible();
  await capture(page, 'trading-bank-pawned');
  await tap(bank.look('Banda Aceh'));
  await expect(page.getByRole('dialog', { name: certificate.title('Banda Aceh') })).toBeVisible();
  await capture(page, 'trading-certificate-pawned');
  await button(page, text.close).last().click();
  await expect(button(page, /^Banda Aceh, .*lagi digadaikan/)).toBeVisible();
  await button(page, bank.name).click();
  await tap(text.redeem(5)[0]);
  await expect(dialog.getByText(certificate.pawned)).toHaveCount(0);
  await dialog.getByRole('button', { name: text.close }).click();
  await expect(button(page, strings.racing.roll)).toBeVisible();
});

test('whoever buys a city is handed its certificate', async ({ page }) => {
  await resume(page, trading('buy', { cells: [27, 18, 25] }));
  await page.waitForTimeout(500);
  await button(page, /^Beli /).click();
  const bought = page.getByRole('dialog', { name: text.certificate.title('Bandung') });
  await expect(bought.getByText(text.certificate.stamp('Adit'))).toBeVisible();
  await expect(bought.getByRole('button', { name: /^Rumah / })).toBeVisible();
  await capture(page, 'trading-bought');
});

// The second tap of a double tap would otherwise answer the next question.
test('a double tap on the dice decides nothing', async ({ page }) => {
  await resume(page, trading('turn', { cells: [23, 18, 25] }));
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
  await resume(page, trading('turn', { cells: [31, 18, 25] }));
  const coins = page.locator('[data-seat="0"] .player-count');
  await expect(coins).toHaveText(text.head(95));
  await page.waitForTimeout(500);
  await button(page, strings.racing.roll).click();
  await expect(page.getByRole('img', { name: strings.racing.rolling })).toBeVisible();
  await expect(coins).toHaveText(text.head(95));
  await expect(page.locator('.pawn.walking')).toHaveCount(1);
  await capture(page, 'trading-walking');
  await expect(page.getByText(text.payday.text(15))).toBeVisible();
  await expect(coins).toHaveText(text.head(95));
  await page.waitForTimeout(300);
  await capture(page, 'trading-payday');
  await expect(page.locator('.pawn.walking')).toHaveCount(0);
  await expect(coins).not.toHaveText(text.head(95));
  await expect(page.locator('[data-seat="0"] .gain')).toBeVisible();
  await capture(page, 'trading-arrived');
});

test('a card can be read before it does anything', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // The first random numbers that bring the neighbors together.
  const match = trading('turn', { cells: [7, 18, 25] });
  const draws = (rngState: number[]) => {
    const rolled = apply({ ...match.state, rngState }, 0, { type: 'roll' });
    if (!rolled.ok) throw new Error(rolled.code);
    return rolled.events.some((event) => event.type === 'surprised' && event.card === 'helpers');
  };
  const seeds = Array.from({ length: 5_000 }, (_, seed) =>
    [1, 2, 3, 4].map((salt) => Math.imul(seed + 1, 2654435761 * salt) >>> 0),
  );
  const rngState = seeds.find(draws);
  if (!rngState) throw new Error('no seed draws the card');
  await resume(page, { ...match, state: { ...match.state, rngState } });
  await page.waitForTimeout(500);
  await button(page, strings.racing.roll).click();
  await expect(page.getByText(text.surprises.helpers.text)).toBeVisible();
  // The longest card, on phones from small to usual.
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 780 });
    await page.waitForTimeout(300);
    await capture(page, `trading-card-${width}`);
    expect.soft(await middleOf(page), `at ${width}`).toEqual({ spill: 0, isInOrder: true });
  }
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

// The news below the board changes all the time. The board and the buttons must not move with it.
for (const [width, height] of [
  [320, 568],
  [360, 740],
  [390, 844],
  [1280, 800],
] as const) {
  test(`nothing moves while the texts change at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.clock.install();
    const match = trading('turn', { lap: 3 });
    const rules = { ...match.state.rules, timer: 30 } as const;
    const names = ['Adit', 'Maharani Ayu', 'Budi Santoso'];
    await resume(page, { ...match, names, state: { ...match.state, rules }, bots: 'hard' });
    await expect(page.getByRole('group', { name: text.board })).toBeVisible();
    await page.evaluate((label) => {
      const places: Record<string, string> = {};
      const dicePlaces: Record<string, string> = {};
      const spills: Record<string, string> = {};
      Object.assign(window, { places, dicePlaces, spills });
      setInterval(() => {
        const board = document.querySelector(`[aria-label="${label}"]`)?.getBoundingClientRect();
        const row = document.querySelector('.bottom .actions')?.getBoundingClientRect();
        if (!board || !row) return;
        const place = [board.top, board.width, row.top].map(Math.round).join(' ');
        places[place] ??= document.querySelector('.bottom')?.textContent ?? '';
        const below = document.querySelector('.middle .below');
        if (below && below.scrollHeight > below.clientHeight) {
          spills[below.textContent ?? ''] = `${below.scrollHeight} in ${below.clientHeight}`;
        }
        // A swap takes the place of the dice.
        const dice = document.querySelector('.middle .dice');
        if (!dice) return;
        const { left, top, width } = dice.getBoundingClientRect();
        const dicePlace = [left, top, width].map(Math.round).join(' ');
        dicePlaces[dicePlace] ??= dice.parentElement?.textContent ?? '';
      }, 50);
    }, text.board);
    for (let step = 0; step < 150; step++) {
      if ((await takeStep(page)) === 'finished') break;
      await page.clock.runFor(600);
    }
    // On the smallest phone the longest news has to scroll.
    const spills = await page.evaluate(() => Reflect.get(window, 'spills') as object);
    if (width > 320) expect(spills).toEqual({});
    for (const what of ['places', 'dicePlaces']) {
      const places = await page.evaluate((key) => Reflect.get(window, key) as object, what);
      expect(Object.keys(places), JSON.stringify(places, null, 2)).toHaveLength(1);
    }
  });
}

const offer = { from: 0 as Seat, give: 4, take: 8, due: 4 };
const states = {
  turn: () => trading('turn', { jailed: [2, 0, 0], cells: [8, 8, 8] }),
  buy: () => trading('buy', { cells: [27, 18, 25] }),
  short: () => trading('buy', { cells: [27, 18, 25], coins: [3, 31, 12] }),
  rent: () => trading('rent'),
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
        const popup = document.querySelector('dialog[open]');
        const edge = popup?.getBoundingClientRect().right ?? 0;
        const row = [...document.querySelectorAll('.bottom .actions button')];
        const buttons = [...(popup?.querySelectorAll('.actions button') ?? [])];
        return {
          popup: buttons.some((one) => one.getBoundingClientRect().right > edge),
          row: row.some((one) => one.getBoundingClientRect().right > clientWidth - 10),
          down: middle.scrollHeight - middle.clientHeight,
          aside: scrollWidth - clientWidth,
          page: document.documentElement.scrollHeight - innerHeight,
        };
      });
      expect
        .soft(spill, `${name} at ${width}`)
        .toEqual({ popup: false, row: false, down: 0, aside: 0, page: 0 });
      expect
        .soft(await middleOf(page), `${name} at ${width}`)
        .toEqual({ spill: 0, isInOrder: true });
      await page.close();
    }
  });
}

test('nothing covers the names and the pictures of the cells ', async ({ browser }) => {
  for (const [width, height] of [
    [320, 568],
    [360, 740],
    [390, 844],
    [1280, 800],
    [1440, 900],
    [1920, 1080],
  ] as const) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    const match = trading('turn');
    // Everything is owned, with each building in turn.
    for (const [property, held] of (match.state.market?.properties ?? []).entries()) {
      held.owner ??= ([0, 1, 2] as const)[property % 3] ?? 0;
      if (property < 16) held.level = (property % 3) + 1;
    }
    for (const full of [false, true]) {
      await resume(page, full ? match : trading('turn'));
      await expect(page.getByRole('group', { name: text.board })).toBeVisible();
      await capture(page, `trading-names-${width}${full ? '-full' : ''}`);
      const covered = await page.evaluate(() =>
        [...document.querySelectorAll('.cell')].flatMap((cell) => {
          const name = cell.querySelector('.name');
          const range = document.createRange();
          if (name) range.selectNodeContents(name);
          // Empty without a name: a phone has no room for it.
          const words = range.getBoundingClientRect();
          const box = cell.getBoundingClientRect();
          const isOutside = name !== null && (words.left < box.left || words.right > box.right);
          const isOver = (part: DOMRect) => (other: Element) => {
            const { left, right, top, bottom } = other.getBoundingClientRect();
            return left < part.right && right > part.left && top < part.bottom && bottom > part.top;
          };
          const marks = [...cell.querySelectorAll('.number, .sale, .lock')];
          const pictures = [...cell.querySelectorAll('.building, .picture')];
          const isCovered =
            (name !== null && [...marks, ...pictures].some(isOver(words))) ||
            pictures.some((picture) => marks.some(isOver(picture.getBoundingClientRect())));
          return isOutside || isCovered ? [cell.ariaLabel] : [];
        }),
      );
      expect.soft(covered, `at ${width}`).toEqual([]);
      await expect(page.locator('.cell .name')).toHaveCount(width < 1000 ? 0 : 32);
    }
    await page.close();
  }
});

test('two browsers play Siji Juragan online while someone watches, until one leaves', async ({
  browser,
}) => {
  const open = async () =>
    (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const [adit, rani, budi] = await Promise.all([open(), open(), open()]);
  await adit.goto('/buat-room');
  await adit.getByRole('textbox', { name: strings.createRoom.names }).fill('Adit');
  await button(adit, strings.games.names.juragan).click();
  await button(adit, strings.createRoom.start).click();
  await expect(adit.getByText(strings.lobby.autoStart)).toBeVisible();
  await budi.goto(adit.url());
  await button(budi, strings.joinRoom.watch).click();
  await expect(budi.getByText(strings.watch.waiting)).toBeVisible();
  await rani.goto(adit.url());
  await rani.getByRole('textbox').fill('Rani');
  await button(rani, strings.joinRoom.start).click();

  await expect(budi.getByRole('group', { name: text.board })).toBeVisible();
  const own = adit.locator('.owner.seat-0').first();
  let ownInitial: string | null = null;
  for (let round = 0; round < 90; round++) {
    await Promise.all([takeStep(adit), takeStep(rani)]);
    if (round === 60) {
      await capture(budi, 'trading-watch');
      await capture(adit, 'trading-online');
    }
    if (ownInitial === null && (await own.isVisible())) ownInitial = await own.innerText();
    await adit.waitForTimeout(100);
  }
  // An owner shows by the initial of their name, also to themselves.
  expect(ownInitial).toBe('A');
  // A match to the last one left takes too long here; the tests of the room play one.
  await button(rani, strings.table.openMenu).click();
  await button(rani, strings.menu.leave).click();
  await expect(button(adit, strings.results.playAgain)).toBeVisible();
  await expect(budi.getByText(/juaranya!$/)).toBeVisible();
});
