import { expect, test, type Page } from '@playwright/test';
import { defaultRules, type GameState } from '@siji/engine';
import { strings } from '../src/strings';
import { handOverDelay, type LocalMatch } from '../src/transport/local';
import { matchWith, number, resume } from './saved-match';

// The other tests run with reduced motion; these watch the cards fly.
test.use({ reducedMotion: 'no-preference' });

type Spot = { x: number; y: number };
type Seen = { flights: Spot[]; places: Record<string, Spot> };

async function open(page: Page, match: LocalMatch) {
  // On a busy machine the hand-over could cover the table before the browser has drawn a flight,
  // so it waits much longer here.
  await page.addInitScript((handOver) => {
    const timeout = window.setTimeout.bind(window);
    window.setTimeout = ((run: () => void, delay = 0) =>
      timeout(run, delay >= handOver ? delay * 20 : delay)) as typeof window.setTimeout;
  }, handOverDelay);
  await resume(page, match);
  // Flights are over in a moment, so the page itself writes down where each card flies to, and
  // where every card and player is at each landing.
  await page.evaluate(() => {
    const seen: Seen = { flights: [], places: {} };
    Object.assign(window, { seen });
    const isFlight = (node: Node): node is HTMLElement =>
      node instanceof HTMLElement && node.classList.contains('flight');
    new MutationObserver((changes) => {
      for (const node of changes.flatMap((change) => [...change.addedNodes]).filter(isFlight)) {
        seen.flights.push({ x: parseFloat(node.style.left), y: parseFloat(node.style.top) });
      }
      const landed = changes.flatMap((change) => [...change.removedNodes]).some(isFlight);
      const table = document.querySelector('main.table');
      if (!landed || !table) return;
      const corner = table.getBoundingClientRect();
      const places = '[data-card], [data-back], [data-shelf], [data-seat] > :first-child';
      for (const place of table.querySelectorAll<HTMLElement>(places)) {
        const { card, back, shelf } = place.dataset;
        const name =
          card ?? shelf ?? (back ? `back-${back}` : `seat-${place.parentElement?.dataset.seat}`);
        const box = place.getBoundingClientRect();
        seen.places[name] = {
          x: box.left + box.width / 2 - corner.left - table.clientLeft,
          y: box.top + box.height / 2 - corner.top - table.clientTop,
        };
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
}

// One card flew to each of these places, in this order, and nothing stays in the air or hidden.
// Cards sway a little, so not to the pixel.
async function expectLandedOn(page: Page, places: string[]) {
  const seen = () => page.evaluate(() => (window as unknown as { seen: Seen }).seen);
  await expect.poll(async () => (await seen()).flights.length).toBe(places.length);
  await expect(page.locator('.flight')).toHaveCount(0);
  await expect(page.locator('.awaited')).toHaveCount(0);
  const { flights, places: found } = await seen();
  for (const [index, name] of places.entries()) {
    expect(Math.abs(flights[index]!.x - found[name]!.x), name).toBeLessThan(8);
    expect(Math.abs(flights[index]!.y - found[name]!.y), name).toBeLessThan(8);
  }
}

const drawButton = (page: Page) =>
  page.getByRole('button', { name: strings.table.draw, exact: true });

test('a drawn card flies from the deck to its place in the hand', async ({ page }) => {
  await open(page, matchWith(2, {}));
  await drawButton(page).click();
  await expectLandedOn(page, ['pile-39']);
});

test('a drawn card that fits lands in a long hand, which scrolls to it', async ({ page }) => {
  const { hands } = matchWith(2, {}).state;
  hands[0] = Array.from({ length: 12 }, (_, index) => number(`long-${index}`, 1));
  // The same number as the top card.
  await open(page, matchWith(2, { hands, drawPile: [number('fits', 9)] }));
  await drawButton(page).click();
  await expectLandedOn(page, ['fits']);
  await expect(page.locator('[data-card="fits"]')).toBeInViewport({ ratio: 0.6 });
});

test('on a laptop, a card whose place is scrolled away lands at the edge of the hand', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const { hands } = matchWith(2, {}).state;
  hands[0] = Array.from({ length: 14 }, (_, index) => number(`long-${index}`, 1));
  await open(page, matchWith(2, { hands }));
  const area = (await page.locator('.hand-area').boundingBox())!;
  const table = (await page.locator('main.table').boundingBox())!;
  await page.keyboard.press('d');
  const seen = () => page.evaluate(() => (window as unknown as { seen: Seen }).seen);
  await expect.poll(async () => (await seen()).flights.length).toBe(1);
  const x = table.x + (await seen()).flights[0]!.x;
  expect(x).toBeGreaterThan(area.x + area.width / 2);
  expect(x).toBeLessThan(area.x + area.width);
});

test('the cards of a +4 fly one by one after the penalty screen', async ({ page }) => {
  const pending = {
    kind: 'wild4',
    total: 4,
    from: 1,
    canChallenge: false,
    bluff: false,
  } as const;
  await open(page, matchWith(2, { phase: 'respond', pending }));
  await page.getByRole('button', { name: new RegExp(`^${strings.penalty.accept(4)}`) }).click();
  await expectLandedOn(page, ['pile-39', 'pile-38', 'pile-37', 'pile-36']);
});

for (const players of [2, 4]) {
  test(`a caught opponent's cards fly to them, with ${players} players`, async ({ page }) => {
    const { hands } = matchWith(players, {}).state;
    hands[1] = [number('last', 1)];
    await open(page, matchWith(players, { hands, catchable: 1 }));
    await page.getByRole('button', { name: strings.table.catchPlayer('Rani') }).click();
    // In the fan every card has its own place; with more opponents they all go to the avatar.
    await expectLandedOn(page, players === 2 ? ['back-1', 'back-2'] : ['seat-1', 'seat-1']);
  });
}

// Siji Ngitung: seat 0's turn, with a 7 on the shelf that a pair in one color of theirs fits.
function counting(change: Partial<GameState> = {}) {
  const { hands } = matchWith(2, {}).state;
  hands[0] = [number('four', 4), number('three', 3), number('ten', 10), number('eight', 8)];
  return matchWith(2, {
    rules: { ...defaultRules, game: 'ngitung' },
    discard: [],
    shelf: [number('seven', 7), number('five', 5)].map((card) => ({ card, matched: [] })),
    hands,
    ...change,
  });
}

test('in Siji Ngitung a card the next player has to draw flies to them', async ({ page }) => {
  await open(page, counting());
  // Cards that can be used bob without end, so a normal click would wait forever.
  for (const card of ['[data-card="four"]', '[data-card="three"]', '[data-shelf="seven"] button']) {
    await page.locator(card).dispatchEvent('click');
  }
  await expectLandedOn(page, ['seat-1']);
});

test('in Siji Ngitung a drawn card flies to the hand, and new cards fly to the shelf', async ({
  page,
}) => {
  await open(page, counting());
  await drawButton(page).click();
  await expectLandedOn(page, ['pile-39']);
  await page.reload();

  const [seven, five] = counting().state.shelf;
  const shelf = [{ ...seven!, matched: [number('six', 6), number('one', 1)] }, five!];
  await open(page, counting({ shelf, owed: 1 }));
  const end = page.getByRole('button', { name: strings.counting.endTurn, exact: true });
  await expect(async () => {
    if (await end.isVisible()) await end.click();
    await expect(page.getByText(strings.counting.putHint(1))).toBeVisible({ timeout: 300 });
  }).toPass();
  await expectLandedOn(page, ['pile-39']);
  await expect(page.locator('[data-shelf="seven"]')).toHaveCount(0);
});
