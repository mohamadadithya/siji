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

// The screen can change under a click when the server pushes a new state; that is not a failure.
async function tap(target: Locator, options: Parameters<Locator['click']>[0] = {}) {
  await target.click({ timeout: 2_000, ...options }).catch(() => undefined);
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
  const hand = page.getByRole('group', { name: strings.table.yourHand });
  if (!(await hand.isVisible())) return 'waiting';
  await capture(page, 'table');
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
  if (await button(strings.table.draw).isEnabled()) {
    await tap(button(strings.table.draw));
    return 'acted';
  }
  return 'waiting';
}
