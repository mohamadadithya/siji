import { expect, test, type Page } from '@playwright/test';
import { armLengths, defaultRules, type Race, type Rules } from '@siji/engine';
import { strings } from '../src/strings';
import { capture, takeStep } from './player';
import { matchWith, resume } from './saved-match';

const text = strings.racing;
const pawn = (steps: number) => ({ steps });

// Three players on the small board, from cells 0, 7 and 14. Seat 0 can kick Rani with a 5, on
// cell 10.
function racing(change: Partial<Race> = {}, board: Rules['board'] = 'near') {
  return matchWith(3, {
    rngState: [1, 2, 3, 4], // rolls a 1 first
    rules: { ...defaultRules, game: 'sijido', board },
    discard: [],
    drawPile: [],
    hands: [[], [], []],
    race: {
      arm: armLengths[board],
      seats: [0, 1, 2],
      pawns: [
        [pawn(5), pawn(24), pawn(-1), pawn(29)],
        [pawn(3), pawn(0), pawn(-1), pawn(-1)],
        [pawn(12), pawn(-1), pawn(-1), pawn(-1)],
      ],
      die: 5,
      sixes: 0,
      shouts: [true, false, true],
      ...change,
    },
  });
}
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true });
const turn = (page: Page, name: string) =>
  page.getByText(strings.table.turnOf(name), { exact: true });
const pawnButton = (page: Page, number: number) =>
  page
    .getByRole('group', { name: text.yourPawns })
    .getByRole('button')
    .nth(number - 1);

test('a round of Siji-do on one device, without handing the phone over', async ({ page }) => {
  await page.clock.install();
  await page.goto('/satu-hp');
  await button(page, strings.games.names.sijido).click();
  // Its own rules only.
  await expect(page.getByText(strings.dareRule.title)).toHaveCount(0);
  await expect(page.getByText(strings.setup.advanced)).toHaveCount(0);
  await expect(button(page, strings.matchLengths.points)).toHaveCount(0);
  await expect(button(page, strings.boards.names.far)).toHaveAttribute('aria-pressed', 'true');
  await button(page, strings.boards.names.near).click();
  await expect(page.getByText(strings.boards.notes.near)).toBeVisible();
  await capture(page, 'racing-setup');
  // Four players at most, and with five the game cannot be picked.
  await button(page, strings.setup.addPlayer).click();
  await button(page, strings.setup.addPlayer).click();
  await expect(button(page, strings.setup.addPlayer)).toHaveCount(0);
  await button(page, strings.games.names.siji).click();
  await button(page, strings.setup.addPlayer).click();
  await expect(button(page, strings.games.names.sijido)).toBeDisabled();
  await expect(page.getByText(strings.games.tooMany('Siji-do', 4))).toBeVisible();
  for (const number of [5, 4]) await button(page, strings.setup.removePlayer(number)).click();
  await button(page, strings.games.names.sijido).click();
  await button(page, strings.setup.start).click();
  let finished = false;
  for (let step = 0; step < 2_000 && !finished; step++) {
    finished = (await takeStep(page)) === 'finished';
    await expect(button(page, strings.passDevice.reveal)).toHaveCount(0);
    await page.clock.runFor(1_000);
    if (step === 60) await capture(page, 'racing-midway');
  }
  expect(finished).toBe(true);
  await expect(page.getByText(text.sum(4, 0))).toHaveCount(1);
  await page.clock.runFor(2_000);
  await capture(page, 'racing-results');
});

test('a pawn tells what it does with the die, and a tap on the board moves it', async ({
  page,
}) => {
  await resume(page, racing());
  await expect(turn(page, 'Adit')).toBeVisible();
  // The kick, the way home, and only a 6 gets out of the cart.
  await expect(pawnButton(page, 1)).toHaveAccessibleName('Pion 1, Sisa 24, Gusur Rani!');
  await expect(pawnButton(page, 2)).toHaveAccessibleName('Pion 2, Sisa 5, Pulang!');
  await expect(pawnButton(page, 3)).toHaveAccessibleName('Pion 3, Gerobak');
  await expect(pawnButton(page, 3)).toBeDisabled();
  await expect(pawnButton(page, 4)).toBeDisabled();
  await capture(page, 'racing-choice');

  // A tap where a pawn would land moves it there.
  await page.locator('.cell.kicks').click();
  // A kick earns another roll.
  await expect(page.getByText(text.rollAgain)).toBeVisible();
  await expect(turn(page, 'Adit')).toBeVisible();
  // Kicked, so this "Siji!" is back; it works once the die is rolled.
  await expect(page.getByRole('img', { name: text.yard('Rani', 3, 0, true) })).toBeVisible();
  await capture(page, 'racing-kicked');
});

test('a pawn walks over every cell on its way', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await resume(page, racing());
  await expect(turn(page, 'Adit')).toBeVisible();
  await page.waitForTimeout(500);
  const places = await pawnButton(page, 1).evaluateHandle((node) => {
    const seen = new Set<string>();
    const spot = () =>
      seen.add(node.style.getPropertyValue('--x') + node.style.getPropertyValue('--y'));
    new MutationObserver(spot).observe(node, { attributeFilter: ['style'] });
    return seen;
  });
  await pawnButton(page, 1).click();
  // Five cells, and to the middle of the last one once the pawn it kicked is gone.
  // The die waits for the walk, and the kick earned another roll.
  await expect(button(page, text.roll)).toBeEnabled();
  expect(await places.evaluate((seen) => seen.size)).toBe(6);
});

test('every cell a pawn walks sounds, and so does the pawn it kicks out', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    const tones: number[] = [];
    const from = AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime = function (value, time) {
      tones.push(value);
      return from.call(this, value, time);
    };
    Object.assign(window, { tones });
  });
  await resume(page, racing());
  await expect(turn(page, 'Adit')).toBeVisible();
  await pawnButton(page, 1).click();
  await expect(page.getByText(text.rollAgain)).toBeVisible();
  const count = (tone: number) =>
    page.evaluate(
      (wanted) =>
        (window as unknown as { tones: number[] }).tones.filter((one) => one === wanted).length,
      tone,
    );
  await expect.poll(() => count(780)).toBe(1); // the kick
  expect(await count(620)).toBe(5);
});

test('the example match of Siji-do walks to the end', async ({ page }) => {
  const { demo } = strings.howToPlay;
  await page.goto('/cara-main');
  await button(page, strings.games.names.sijido).click();
  for (const [scene, caption] of demo.captions.sijido.entries()) {
    if (scene > 0) await button(page, demo.next).click();
    await expect(page.getByText(caption, { exact: true })).toBeVisible();
    await capture(page, `racing-demo-${scene}`);
  }
  await expect(button(page, demo.next)).toBeDisabled();
  await expect(page.locator('.demo .won')).toBeVisible();
  // Nothing in the picture can be tapped.
  await expect(page.locator('.demo .stage button:enabled')).toHaveCount(0);
});

test('the die is the button: one tap rolls it, and pawns wait until it lands', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await resume(page, racing({ die: null }));
  await button(page, text.roll).click();
  await expect(button(page, text.rolling)).toBeDisabled();
  await expect(pawnButton(page, 1)).toBeDisabled();
  await expect(button(page, /^Dadu [1-6]$/)).toBeDisabled();
  await expect(pawnButton(page, 1)).toBeEnabled();
});

test('a pawn goes by itself when there is nothing to choose', async ({ page }) => {
  const pawns = [
    [pawn(12), pawn(29), pawn(29), pawn(29)],
    [pawn(3), pawn(0), pawn(-1), pawn(-1)],
    [pawn(12), pawn(-1), pawn(-1), pawn(-1)],
  ];
  await resume(page, racing({ pawns, shouts: [false, true, true] }));
  await expect(page.getByText(text.movesAlone(5))).toBeVisible();
  await expect(turn(page, 'Rani')).toBeVisible();
});

test('every pawn waits in the cart for a 6, and other rolls pass the turn', async ({ page }) => {
  const home = Array(4).fill(pawn(-1));
  await resume(page, racing({ die: null, pawns: [home, home, home] }));
  await button(page, text.roll).click();
  await expect(turn(page, 'Rani')).toBeVisible();
  await expect(page.getByText(strings.notices.stuck('Adit', 1))).toBeVisible();
  await expect(page.getByRole('img', { name: text.yard('Adit', 4, 0, true) })).toBeVisible();
});

test('the die lands on its number, without showing another one on the ground', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await resume(page, racing({ die: null }));
  const frames = page.locator('.cube').evaluate(
    (cube) =>
      new Promise<{ pips: number; at: number }[]>((resolve) => {
        const seen: { pips: number; at: number }[] = [];
        const tumble = () => cube.getAnimations()[0];
        const look = () => {
          const at = Number(tumble()?.currentTime ?? 0);
          if (cube.closest('.rolling'))
            seen.push({ pips: cube.querySelectorAll('circle').length, at });
          else if (seen.length > 0) return resolve(seen);
          requestAnimationFrame(look);
        };
        look();
      }),
  );
  await button(page, text.roll).click();
  const seen = await frames;
  const last = seen.at(-1)?.pips;
  expect(new Set(seen.map(({ pips }) => pips)).size).toBeGreaterThan(1);
  // It is back on the ground at three quarters of the 700 ms.
  expect(seen.filter(({ at }) => at > 500).every(({ pips }) => pips === last)).toBe(true);
});

test('moving with a 6 earns another roll', async ({ page }) => {
  await resume(page, racing({ die: 6 }));
  await expect(turn(page, 'Adit')).toBeVisible();
  await expect(pawnButton(page, 3)).toHaveAccessibleName('Pion 3, Gerobak, Keluar');
  await pawnButton(page, 3).click();
  await expect(turn(page, 'Adit')).toBeVisible();
  await expect(button(page, text.roll)).toBeEnabled();
  await capture(page, 'racing-again');
});

test('"Siji!" makes the die a 1', async ({ page }) => {
  await resume(page, racing());
  await expect(turn(page, 'Adit')).toBeVisible();
  await button(page, text.shout(5)).click();
  await expect(button(page, text.die(1))).toBeVisible();
  await expect(button(page, strings.table.call)).toBeDisabled();
  await expect(pawnButton(page, 1)).toHaveAccessibleName('Pion 1, Sisa 24, Maju 1');
});

test('tapping a pawn twice does not move for the next player', async ({ page }) => {
  await resume(page, racing({ die: 3 }));
  await expect(turn(page, 'Adit')).toBeVisible();
  await pawnButton(page, 1).dblclick();
  await expect(turn(page, 'Rani')).toBeVisible();
  await page.waitForTimeout(300);
  await expect(button(page, text.roll)).toBeEnabled();
});

test('a turn of Siji-do works from the keyboard', async ({ page }) => {
  await resume(page, racing({ die: null }));
  await expect(turn(page, 'Adit')).toBeVisible();
  await expect(button(page, text.roll)).toBeEnabled();
  await page.keyboard.press('d');
  await expect(pawnButton(page, 1)).toBeEnabled();
  await page.keyboard.press('1');
  await expect(turn(page, 'Rani')).toBeVisible();
});

test('two browsers finish Siji-do online while someone watches', async ({ browser }) => {
  const open = async () =>
    (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const [adit, rani, budi] = await Promise.all([open(), open(), open()]);
  await adit.goto('/buat-room');
  await adit.getByRole('textbox', { name: strings.createRoom.names }).fill('Adit');
  await button(adit, strings.games.names.sijido).click();
  await button(adit, strings.boards.names.middle).click();
  await expect(button(adit, strings.createRoom.people(5))).toHaveCount(0);
  await button(adit, strings.createRoom.start).click();
  await expect(adit.getByText(strings.lobby.autoStart)).toBeVisible();
  await budi.goto(adit.url());
  await button(budi, strings.joinRoom.watch).click();
  await expect(budi.getByText(strings.watch.waiting)).toBeVisible();
  await rani.goto(adit.url());
  await rani.getByRole('textbox').fill('Rani');
  await button(rani, strings.joinRoom.start).click();

  await expect(budi.getByRole('img', { name: text.yard('Adit', 4, 0, true) })).toBeVisible();
  for (let round = 0; round < 2_000; round++) {
    const results = await Promise.all([takeStep(adit), takeStep(rani)]);
    if (round === 60) {
      await capture(budi, 'racing-watch');
      await capture(adit, 'racing-online');
    }
    if (results.includes('finished')) break;
    await adit.waitForTimeout(100);
  }
  for (const page of [adit, rani]) {
    await expect(button(page, strings.results.playAgain)).toBeVisible();
  }
  await expect(budi.getByText(/juaranya!$/)).toBeVisible();
});

test('the guide explains Siji-do', async ({ page }) => {
  await page.goto('/cara-main');
  await button(page, strings.games.names.sijido).click();
  await expect(page.getByText(strings.howToPlay.racing.intro)).toBeVisible();
  await expect(page.getByRole('heading', { name: strings.howToPlay.call.title })).toHaveCount(0);
  await capture(page, 'racing-guide');
});

test('the board fits a laptop', async ({ browser }) => {
  for (const [width, height, board] of [
    [1280, 800, 'middle'],
    [1280, 720, 'far'],
    [1280, 620, 'near'],
  ] as const) {
    const page = await (await browser.newContext({ viewport: { width, height } })).newPage();
    await resume(page, racing({}, board));
    await expect(turn(page, 'Adit')).toBeVisible();
    await capture(page, `racing-${height}`);
    const over = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    expect(over).toBeLessThanOrEqual(0);
  }
});
