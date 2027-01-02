import { expect, test, type Browser, type Page } from './test';
import { remoteDareChallenges } from '@siji/engine';
import { strings } from '../src/strings';
import { capture, takeStep } from './player';

async function phone(browser: Browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  return { context, page: await context.newPage() };
}

test('two browsers finish a match online, with one drop and reconnect', async ({ browser }) => {
  const adit = await phone(browser);
  await adit.page.goto('/');
  await adit.page.getByRole('button', { name: strings.splash.start }).click();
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
  // Rounds are counted, not timed: under load many are waits. The test timeout catches a hang.
  for (let round = 0; round < 20_000; round++) {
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
  // One of the two won; the other reads their own place.
  const second = (page: Page) => page.getByText(strings.ranking.yours(2)).count();
  expect((await second(adit.page)) + (await second(raniPage))).toBe(1);
});

test('four browsers fill a room of four, and the creator starts the match', async ({ browser }) => {
  const adit = await phone(browser);
  await adit.page.goto('/buat-room');
  await adit.page.getByRole('textbox', { name: strings.createRoom.names }).fill('Adit');
  await adit.page.getByRole('button', { name: strings.createRoom.people(4) }).click();
  await adit.page.getByRole('button', { name: strings.createRoom.start }).click();
  const start = adit.page.getByRole('button', { name: strings.lobby.start });
  await expect(start).toBeDisabled();
  const link = adit.page.url();

  const pages = [adit.page];
  for (const name of ['Rani', 'Budi', 'Sari']) {
    const guest = await phone(browser);
    await guest.page.goto(link);
    await guest.page.getByRole('textbox').fill(name);
    await guest.page.getByRole('button', { name: strings.joinRoom.start }).click();
    await expect(guest.page.getByText(strings.lobby.waitForHost('Adit'))).toBeVisible();
    pages.push(guest.page);
  }
  await capture(adit.page, 'lobby-four');
  await start.click();

  for (let round = 0; round < 20_000; round++) {
    const results = await Promise.all(pages.map((page) => takeStep(page)));
    if (results.includes('finished')) break;
    if (!results.includes('acted')) await adit.page.waitForTimeout(50);
  }
  for (const page of pages) {
    await expect(page.getByRole('button', { name: strings.results.playAgain })).toBeVisible();
  }
  await capture(adit.page, 'results-online-four');
});

test('someone with the link can watch, and is offered to watch when the room is full', async ({
  browser,
}) => {
  const adit = await phone(browser);
  await adit.page.goto('/buat-room');
  await adit.page.getByRole('textbox', { name: strings.createRoom.names }).fill('Adit');
  await adit.page.getByRole('button', { name: strings.createRoom.start }).click();
  await expect(adit.page.getByText(strings.lobby.autoStart)).toBeVisible();
  const link = adit.page.url();

  const budi = await phone(browser);
  await budi.page.goto(link);
  await budi.page.getByRole('button', { name: strings.joinRoom.watch }).click();
  await expect(budi.page.getByText(strings.watch.waiting)).toBeVisible();
  await expect(adit.page.getByText(strings.watch.count(1))).toBeVisible();

  const rani = await phone(browser);
  await rani.page.goto(link);
  await rani.page.getByRole('textbox').fill('Rani');
  await rani.page.getByRole('button', { name: strings.joinRoom.start }).click();
  await expect(budi.page.getByText(/^Giliran (Adit|Rani)$/)).toBeVisible();
  await capture(budi.page, 'watch');
  await expect(budi.page.getByRole('group', { name: strings.table.yourHand })).toHaveCount(0);

  const sari = await phone(browser);
  await sari.page.goto(link);
  await sari.page.getByRole('textbox').fill('Sari');
  await sari.page.getByRole('button', { name: strings.joinRoom.start }).click();
  await expect(sari.page.getByText(strings.errors.room_full)).toBeVisible();
  await capture(sari.page, 'join-full');
  await sari.page.getByRole('button', { name: strings.joinRoom.watch }).click();
  await expect(sari.page.getByText(strings.watch.label)).toBeVisible();
});

test('a code without a room shows an error on the home screen', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: strings.splash.start }).click();
  await page.getByRole('textbox', { name: strings.home.roomCode }).fill('zzzzz');
  await page.getByRole('button', { name: strings.home.join }).click();
  await page.getByRole('textbox').fill('Budi');
  await page.getByRole('button', { name: strings.joinRoom.start }).click();
  await expect(page.getByText(strings.errors.room_not_found)).toBeVisible();
  await capture(page, 'home-wrong-code');
});

test('players chat: everyone in the lobby, only the own team in a match', async ({ browser }) => {
  const adit = await phone(browser);
  await adit.page.goto('/buat-room');
  await adit.page.getByRole('textbox', { name: strings.createRoom.names }).fill('Adit');
  await adit.page.getByRole('button', { name: strings.createRoom.people(4) }).click();
  await adit.page.getByRole('switch', { name: strings.houseRules.teams.name }).click();
  await adit.page.getByRole('button', { name: strings.createRoom.start }).click();
  const start = adit.page.getByRole('button', { name: strings.lobby.start });
  await expect(start).toBeDisabled();

  const guests: Page[] = [];
  for (const name of ['Rani', 'Budi', 'Sari']) {
    const guest = await phone(browser);
    await guest.page.goto(adit.page.url());
    await guest.page.getByRole('textbox').fill(name);
    await guest.page.getByRole('button', { name: strings.joinRoom.start }).click();
    await expect(guest.page.getByText(strings.lobby.waitForHost('Adit'))).toBeVisible();
    guests.push(guest.page);
  }
  const [rani, budi, sari] = guests as [Page, Page, Page];

  await adit.page.getByRole('button', { name: strings.chat.open }).click();
  await adit.page.getByRole('button', { name: 'Mantap!' }).click();
  await adit.page.getByRole('button', { name: strings.chat.close }).click();
  for (const page of guests) {
    await expect(page.getByRole('button', { name: strings.chat.openNew(1) })).toBeVisible();
  }

  await start.click();
  await expect(rani.getByRole('group', { name: strings.table.yourHand })).toBeVisible();
  await expect(rani.getByRole('main')).toHaveCount(1);
  const cards = await rani.getByRole('group', { name: strings.table.yourHand }).innerHTML();
  await rani.getByRole('button', { name: strings.chat.openNew(1) }).click();
  // The letters of the table's shortcuts stay in the text field.
  await rani.getByRole('textbox', { name: strings.chat.input }).pressSequentially('ds rahasia');
  await rani.keyboard.press('Enter');
  const log = (page: Page) => page.getByRole('log', { name: strings.chat.messages });
  await expect(log(rani).getByText('ds rahasia')).toBeVisible();
  await capture(rani, 'chat');
  expect(await rani.getByRole('group', { name: strings.table.yourHand }).innerHTML()).toBe(cards);

  // Sari is on Rani's team; Adit and Budi are not.
  await expect(sari.getByRole('button', { name: strings.chat.openNew(2) })).toBeVisible();
  await budi.getByRole('button', { name: strings.chat.openNew(1) }).click();
  await expect(log(budi).getByRole('listitem')).toHaveCount(1);

  // A reload brings the messages back.
  await sari.reload();
  await sari.getByRole('button', { name: strings.chat.open }).click();
  await expect(log(sari).getByRole('listitem')).toHaveCount(2);
});

test('the host closes the room, and the others are told why', async ({ browser }) => {
  const adit = await phone(browser);
  await adit.page.goto('/buat-room');
  await adit.page.getByRole('textbox', { name: strings.createRoom.names }).fill('Adit');
  await adit.page.getByRole('button', { name: strings.createRoom.people(3) }).click();
  await adit.page.getByRole('button', { name: strings.createRoom.start }).click();
  const close = adit.page.getByRole('button', { name: strings.closeRoom.button });
  await expect(close).toBeVisible();

  const rani = await phone(browser);
  await rani.page.goto(adit.page.url());
  await rani.page.getByRole('textbox').fill('Rani');
  await rani.page.getByRole('button', { name: strings.joinRoom.start }).click();

  const sari = await phone(browser);
  await sari.page.goto(`${adit.page.url()}/tonton`);
  await expect(sari.page.getByText(strings.watch.waiting)).toBeVisible();

  // The button is there for the host only.
  await expect(rani.page.getByText(strings.lobby.waitForHost('Adit'))).toBeVisible();
  await expect(rani.page.getByRole('button', { name: strings.closeRoom.button })).toHaveCount(0);
  await close.click();
  await capture(adit.page, 'close-room');
  await adit.page.getByRole('button', { name: strings.closeRoom.cancel }).click();
  await expect(rani.page.getByText(strings.lobby.waitForHost('Adit'))).toBeVisible();
  await close.click();
  await adit.page.getByRole('button', { name: strings.closeRoom.confirm }).click();

  for (const { page } of [rani, sari]) {
    await expect(page.locator('#join-error')).toHaveText(strings.errors.room_closed);
    await expect(page.locator('#join-error')).toBeInViewport();
    await expect(page.getByRole('textbox')).toHaveValue('');
  }
  await expect(adit.page.getByRole('button', { name: strings.home.createRoom })).toBeVisible();
  await expect(adit.page.getByText(strings.errors.room_closed)).toHaveCount(0);
});

test('three browsers and a spectator go through a dare from afar', async ({ browser }) => {
  const adit = await phone(browser);
  await adit.page.goto('/buat-room');
  await adit.page.getByRole('textbox', { name: strings.createRoom.names }).fill('Adit');
  await adit.page.getByRole('button', { name: strings.createRoom.people(3) }).click();
  // Several rounds, for the rare round in which nobody plays a WANI! card.
  await adit.page.getByRole('button', { name: strings.matchLengths.points }).click();
  await adit.page.getByRole('button', { name: strings.dareRule.choices.remote }).click();
  await adit.page.getByRole('button', { name: strings.createRoom.start }).click();
  await expect(adit.page.getByText(strings.rulesSummary.dare.remote)).toBeVisible();

  const pages = [adit.page];
  for (const name of ['Rani', 'Budi']) {
    const guest = await phone(browser);
    await guest.page.goto(adit.page.url());
    await guest.page.getByRole('textbox').fill(name);
    await guest.page.getByRole('button', { name: strings.joinRoom.start }).click();
    await expect(guest.page.getByText(strings.lobby.waitForHost('Adit'))).toBeVisible();
    pages.push(guest.page);
  }
  const sari = await phone(browser);
  await sari.page.goto(`${adit.page.url()}/tonton`);
  await adit.page.getByRole('button', { name: strings.lobby.start }).click();

  const names = ['Adit', 'Rani', 'Budi'];
  // Case matters: a WANI! card in the hand is a button too.
  const accept = (page: Page) =>
    page.getByRole('button', { name: new RegExp(`^${strings.dare.accept}`) });
  const daredSeat = async () =>
    (await Promise.all(pages.map((page) => accept(page).isVisible()))).indexOf(true);
  let target = await daredSeat();
  for (let round = 0; round < 20_000 && target === -1; round++) {
    const results = await Promise.all(pages.map((page) => takeStep(page)));
    expect(results).not.toContain('finished');
    if (!results.includes('acted')) await adit.page.waitForTimeout(50);
    target = await daredSeat();
  }

  // Everyone reads the same challenge, one that works in the chat.
  const name = names[target]!;
  const paper = await pages[target]!.locator('.paper p').innerText();
  expect(strings.dare.challenges.slice(0, remoteDareChallenges)).toContain(paper);
  for (const page of [...pages, sari.page]) await expect(page.getByText(paper)).toBeVisible();

  await accept(pages[target]!).click();
  await expect(pages[target]!.getByText(strings.dare.perform)).toBeVisible();
  const fail = (page: Page) => page.getByRole('button', { name: strings.dare.fail });
  const others = pages.filter((_, seat) => seat !== target);
  await expect(sari.page.getByText(strings.dare.watchThem(name))).toBeVisible();
  for (const page of others) await capture(page, `dare-online-${others.indexOf(page)}`);
  // Only the player who did not play the card judges.
  await expect(fail(others[0]!).or(others[0]!.getByText(strings.dare.notJuror))).toBeVisible();
  const juror = (await fail(others[0]!).isVisible()) ? others[0]! : others[1]!;
  const notJuror = others.find((page) => page !== juror)!;
  await expect(notJuror.getByText(strings.dare.notJuror)).toBeVisible();
  await expect(fail(notJuror)).toHaveCount(0);

  // The first half second takes no votes.
  await expect(async () => {
    await fail(juror).click({ timeout: 500 });
    await expect(notJuror.getByText(strings.notices.failed(name, 4))).toBeVisible({
      timeout: 1_000,
    });
  }).toPass();
  await expect(notJuror.getByRole('group', { name: strings.table.yourHand })).toBeVisible();
});

test('two players wait for someone to judge, who sees the table and decides a dare', async ({
  browser,
}) => {
  const adit = await phone(browser);
  await adit.page.goto('/buat-room');
  await adit.page.getByRole('textbox', { name: strings.createRoom.names }).fill('Adit');
  // Several rounds, for the rare round in which nobody plays a WANI! card.
  await adit.page.getByRole('button', { name: strings.matchLengths.points }).click();
  await adit.page.getByRole('button', { name: strings.dareRule.choices.remote }).click();
  await expect(adit.page.getByText(strings.dareRule.twoPlayers)).toBeVisible();
  await capture(adit.page, 'judge-setup');
  await adit.page.getByRole('button', { name: strings.createRoom.start }).click();
  await expect(adit.page.getByText(strings.lobby.autoStartJudged)).toBeVisible();

  const enter = async (name: string) => {
    const guest = await phone(browser);
    await guest.page.goto(adit.page.url());
    await guest.page.getByRole('textbox').fill(name);
    await guest.page.getByRole('button', { name: strings.joinRoom.start }).click();
    return guest.page;
  };
  const rani = await enter('Rani');
  await expect(rani.getByText(strings.lobby.autoStartJudged)).toBeVisible();
  await expect(rani.getByText(strings.lobby.judgeWanted)).toBeVisible();
  await rani.getByText(strings.lobby.judgeWanted).scrollIntoViewIfNeeded();
  await capture(rani, 'judge-lobby');
  const budi = await enter('Budi');
  await expect(budi.getByText(strings.watch.duty)).toBeVisible();
  await expect(budi.getByRole('button', { name: strings.chat.open })).toBeVisible();
  await capture(budi, 'judge-waiting');

  const players = [adit.page, rani];
  const accept = (page: Page) =>
    page.getByRole('button', { name: new RegExp(`^${strings.dare.accept}`) });
  const daredSeat = async () =>
    (await Promise.all(players.map((page) => accept(page).isVisible()))).indexOf(true);
  let target = await daredSeat();
  for (let round = 0; round < 20_000 && target === -1; round++) {
    const results = await Promise.all(players.map((page) => takeStep(page)));
    expect(results).not.toContain('finished');
    if (!results.includes('acted')) await budi.waitForTimeout(50);
    target = await daredSeat();
  }
  const [dared, other] = [players[target]!, players[1 - target]!];
  await accept(dared).click();
  await expect(other.getByText(strings.dare.notJuror)).toBeVisible();
  await expect(budi.getByText(strings.dare.judge)).toBeVisible();
  await capture(budi, 'judge-voting');
  // The first half second takes no votes, and the last screen can still be fading out.
  await expect(async () => {
    await budi.getByRole('button', { name: strings.dare.fail }).click({ timeout: 500 });
    await expect(budi.getByRole('button', { name: strings.dare.fail })).toHaveCount(0, {
      timeout: 1_000,
    });
  }).toPass();
  await expect(budi.getByText(strings.watch.duty)).toBeVisible();
  await expect(other.getByRole('group', { name: strings.table.yourHand })).toBeVisible();

  // Play goes on without them.
  await budi.getByRole('button', { name: strings.disconnected.leave }).click();
  await expect(budi.getByRole('button', { name: strings.home.createRoom })).toBeVisible();
  await expect(adit.page.getByText(strings.disconnected.title('Budi'))).toHaveCount(0);
  await expect(adit.page.getByRole('group', { name: strings.table.yourHand })).toBeVisible();
});

test('a weak connection is announced, and one that is gone is made again', async ({ browser }) => {
  const { page } = await phone(browser);
  // While the network is weak, nothing from the room gets through.
  let weak = false;
  const held: (() => void)[] = [];
  await page.routeWebSocket(/\/parties\/room\//, (socket) => {
    socket.connectToServer().onMessage((message) => {
      if (weak) held.push(() => socket.send(message));
      else socket.send(message);
    });
  });
  await page.goto('/buat-room');
  await page.getByRole('textbox', { name: strings.createRoom.names }).fill('Adit');
  await page.getByRole('button', { name: strings.createRoom.start }).click();
  await expect(page.getByText(strings.lobby.autoStart)).toBeVisible();
  const notice = page.getByText(strings.offline.slow);
  await expect(notice).toHaveCount(0);

  weak = true;
  await expect(notice).toBeVisible({ timeout: 10_000 });
  // Nothing lies over it.
  const onTop = await notice.evaluate((element: HTMLElement) => {
    element.style.pointerEvents = 'auto';
    const { left, top, width, height } = element.getBoundingClientRect();
    return document.elementFromPoint(left + width / 2, top + height / 2) === element;
  });
  expect(onTop).toBe(true);
  await capture(page, 'connection-slow');
  weak = false;
  for (const send of held.splice(0)) send();
  await expect(notice).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByText(strings.lobby.autoStart)).toBeVisible();

  weak = true;
  const lost = page.getByText(strings.offline.title);
  await expect(lost).toBeVisible({ timeout: 25_000 });
  // A new socket that brings nothing is no connection yet.
  await page.waitForTimeout(3_000);
  await expect(lost).toBeVisible();
  weak = false;
  await expect(page.getByText(strings.lobby.autoStart)).toBeVisible({ timeout: 20_000 });
  await expect(notice).toHaveCount(0);
});
