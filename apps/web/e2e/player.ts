import type { Locator, Page } from '@playwright/test';
import { strings } from '../src/strings';

const screenshotDir = process.env.SCREENSHOT_DIR;

// Saves the first sighting of each screen when SCREENSHOT_DIR is set, for visual review.
const seen = new Set<string>();
export async function capture(page: Page, name: string) {
  if (!screenshotDir || seen.has(name)) return;
  seen.add(name);
  await page.screenshot({ path: `${screenshotDir}/${name}.png` });
}

// The screen can change under a click when a new state arrives; that is not a failure. Every
// target is checked as visible first, so a short wait covers the longest screen transition, and
// a target that went away costs little.
async function tap(target: Locator, options: Parameters<Locator['click']>[0] = {}) {
  await target.click({ timeout: 750, ...options }).catch(() => undefined);
}

// One move of a careless player: first playable card, otherwise draw, keep, or accept.
export async function takeStep(page: Page): Promise<'finished' | 'acted' | 'waiting'> {
  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true });
  if (await button(strings.results.playAgain).isVisible()) return 'finished';
  if (await button(strings.results.nextRound).isVisible()) {
    await capture(page, 'results-round');
    await tap(button(strings.results.nextRound));
    return 'acted';
  }
  if (await button(strings.passDevice.reveal).isVisible()) {
    await capture(page, 'pass-device');
    await tap(button(strings.passDevice.reveal));
    return 'acted';
  }
  if (await page.getByRole('heading', { name: strings.swapPicker.title }).isVisible()) {
    await capture(page, 'swap-picker');
    await tap(page.getByRole('button', { name: /kartu$/ }).first());
    return 'acted';
  }
  if (await button(strings.colorPicker.cancel).isVisible()) {
    await capture(page, 'color-picker');
    await tap(button(new RegExp(`^${strings.colors.koral}$`)));
    return 'acted';
  }
  const accept = page.getByRole('button', { name: /^Ambil \d+ kartu/ });
  if (await accept.isVisible()) {
    await capture(page, 'penalty');
    await tap(accept);
    return 'acted';
  }
  const plates = page.getByRole('group', { name: strings.refusing.plates });
  if (await plates.isVisible()) return refusingStep(page, plates);
  const pawns = page.getByRole('group', { name: strings.racing.yourPawns });
  if (await pawns.isVisible()) return racingStep(page, pawns);
  const market = page.getByRole('group', { name: strings.trading.board });
  if (await market.isVisible()) return tradingStep(page);
  const hand = page.getByRole('group', { name: strings.table.yourHand });
  if (!(await hand.isVisible())) return 'waiting';
  await capture(page, 'table');
  // On the opponent's turn (in one-device mode: while the move lands, before the hand-over),
  // there is nothing to do.
  if (!(await page.getByText(strings.table.yourTurn, { exact: true }).isVisible()))
    return 'waiting';
  const shelf = page.getByRole('group', { name: strings.counting.shelf });
  if (await shelf.isVisible()) return countingStep(page, hand, shelf);
  const playable = hand.locator('button[aria-disabled="false"]');
  if ((await playable.count()) > 0) {
    // Cards overlap, so tap the visible left edge like a thumb would.
    await tap(playable.first(), { position: { x: 20, y: 40 } });
    await tap(playable.first(), { position: { x: 20, y: 40 } });
    return 'acted';
  }
  if (await button(strings.table.keep).isVisible()) {
    await tap(button(strings.table.keep));
    return 'acted';
  }
  if (
    await button(strings.table.draw)
      .isEnabled({ timeout: 2_000 })
      .catch(() => false)
  ) {
    await tap(button(strings.table.draw));
    return 'acted';
  }
  return 'waiting';
}

// One tap of a player of Siji Nolak who refuses while they have tea.
async function refusingStep(page: Page, plates: Locator): Promise<'acted' | 'waiting'> {
  await capture(page, 'refusing-table');
  const enabled = (name: string) =>
    plates.getByRole('button', { name: new RegExp(`^${name}`) }).and(page.locator(':enabled'));
  for (const target of [enabled(strings.refusing.refuse), enabled(strings.refusing.take)]) {
    if ((await target.count()) === 0) continue;
    await tap(target.first());
    return 'acted';
  }
  return 'waiting';
}

// One tap of a player of Siji-do who always moves the first pawn they can.
async function racingStep(page: Page, pawns: Locator): Promise<'acted' | 'waiting'> {
  await capture(page, 'racing-table');
  const roll = page
    .getByRole('button', { name: strings.racing.roll })
    .and(page.locator(':enabled'));
  const pawn = pawns.locator('button:enabled');
  for (const target of [roll, pawn]) {
    if ((await target.count()) === 0) continue;
    await tap(target.first());
    return 'acted';
  }
  return 'waiting';
}

// One tap of a player of Siji Juragan who buys, builds and agrees to everything.
async function tradingStep(page: Page): Promise<'acted' | 'waiting'> {
  await capture(page, 'trading-table');
  const text = strings.trading;
  const choices = /^(Beli|Siji!|Bayar|Pinjam|Rumah|Hotel|Landmark) /;
  const pass = text.pass[0] ?? '';
  const inDebt = await page.getByText(text.debtText).isVisible();
  // A certificate covers everything else.
  const inside = [choices, ...(inDebt ? [/^Gadai /] : [pass]), text.close];
  const outside = [
    strings.racing.roll,
    text.accept,
    choices,
    pass,
    new RegExp(text.pickable),
    text.endTurn[0] ?? '',
  ];
  const isCovered = await page.locator('dialog[open]').isVisible();
  const names = isCovered ? inside : outside;
  for (const name of names) {
    const target = page.getByRole('button', { name, exact: true });
    if ((await target.count()) === 0) continue;
    await tap(target.first());
    return 'acted';
  }
  return 'waiting';
}

// One tap of a player of Siji Ngitung who matches whatever they can.
async function countingStep(page: Page, hand: Locator, shelf: Locator): Promise<'acted'> {
  const text = strings.counting;
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const edge = { position: { x: 20, y: 40 } };
  const chosen = hand.locator('button[aria-pressed="true"]');
  if (await button(text.put).isVisible()) {
    await capture(page, 'counting-place');
    if ((await chosen.count()) === 0) await tap(hand.getByRole('button').first(), edge);
    await tap(button(text.put));
    return 'acted';
  }
  const target = shelf.locator('button[aria-disabled="false"]');
  if ((await target.count()) > 0) {
    await capture(page, 'counting-target');
    await tap(target.first());
    return 'acted';
  }
  const partner = hand.getByRole('button', { name: text.partner('') });
  if ((await partner.count()) > 0) {
    await capture(page, 'counting-partner');
    await tap(partner.first(), edge);
    return 'acted';
  }
  const useful = hand.locator('button[aria-disabled="false"]');
  if ((await useful.count()) > 0) await tap(useful.first(), edge);
  else if (await button(strings.table.draw).isVisible()) await tap(button(strings.table.draw));
  // Done ignores taps for a moment after it takes the place of Draw.
  else await tap(button(text.endTurn));
  return 'acted';
}
