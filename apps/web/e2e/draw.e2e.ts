import { expect, test, type Locator, type Page } from '@playwright/test';
import { apply, createGame, defaultRules, type Card, type GameState } from '@siji/engine';
import { localGamePath } from '../src/lib/routes';
import { strings } from '../src/strings';
import type { LocalMatch } from '../src/transport/local';

// The other tests run with reduced motion; these watch the cards fly.
test.use({ reducedMotion: 'no-preference' });

const number = (id: string, value: number): Card => ({
  id,
  color: 'laut',
  face: { kind: 'number', value },
});

// A match in the middle of seat 0's turn, with koral on the table and nothing in hand that fits.
function matchWith(players: number, change: Partial<GameState>): LocalMatch {
  const names = ['Adit', 'Rani', 'Budi', 'Sari'].slice(0, players);
  const dealt = apply(createGame(defaultRules, [1, 2, 3, 4], players), 0, { type: 'nextRound' });
  if (!dealt.ok) throw new Error(dealt.code);
  const state: GameState = {
    ...dealt.state,
    phase: 'turn',
    turn: 0,
    activeColor: 'koral',
    discard: [{ id: 'top', color: 'koral', face: { kind: 'number', value: 9 } }],
    drawPile: Array.from({ length: 40 }, (_, index) => number(`pile-${index}`, 2)),
    hands: names.map((_, seat) => [1, 3, 5].map((value) => number(`hand-${seat}-${value}`, value))),
    ...change,
  };
  return { names, state, shownSeat: 0 };
}

async function open(page: Page, match: LocalMatch) {
  await page.addInitScript(
    (saved) => localStorage.setItem('siji:local-match', saved),
    JSON.stringify(match),
  );
  await page.goto(localGamePath);
  // Every flight is written down, because it is over in a moment: where on the table it
  // lands. The table itself may still be growing into place then.
  await page.evaluate(() => {
    const landings: { x: number; y: number }[] = [];
    Object.assign(window, { landings });
    new MutationObserver((changes) => {
      for (const node of changes.flatMap((change) => [...change.addedNodes])) {
        if (node instanceof HTMLElement && node.classList.contains('flight')) {
          landings.push({ x: node.offsetLeft, y: node.offsetTop });
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
}

const landings = (page: Page) =>
  page.evaluate(() => (window as unknown as { landings: { x: number; y: number }[] }).landings);

// The cards landed on these elements, in this order. Cards sway a little, so not to the pixel.
async function expectLandedOn(page: Page, places: Locator[]) {
  const spots = await landings(page);
  const corner = await page.locator('main.table').evaluate((table) => {
    const { left, top } = table.getBoundingClientRect();
    return { x: left + table.clientLeft, y: top + table.clientTop };
  });
  expect(spots).toHaveLength(places.length);
  for (const [index, place] of places.entries()) {
    const box = (await place.boundingBox())!;
    expect(Math.abs(corner.x + spots[index]!.x - (box.x + box.width / 2))).toBeLessThan(8);
    expect(Math.abs(corner.y + spots[index]!.y - (box.y + box.height / 2))).toBeLessThan(8);
  }
}

// Nothing stays in the air, and no place in a hand stays empty.
async function expectLanded(page: Page) {
  await expect(page.locator('.flight')).toHaveCount(0);
  await expect(page.locator('.awaited')).toHaveCount(0);
}

test('a drawn card flies from the deck to its place in the hand', async ({ page }) => {
  await open(page, matchWith(2, {}));
  const hand = page.getByRole('group', { name: strings.table.yourHand });
  await page.getByRole('button', { name: strings.table.draw, exact: true }).click();
  await expect(hand.getByRole('button')).toHaveCount(4);
  await expectLanded(page);
  await expectLandedOn(page, [hand.getByRole('button').last()]);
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
  const hand = page.getByRole('group', { name: strings.table.yourHand });
  await expect(hand.getByRole('button')).toHaveCount(7);
  await expectLanded(page);
  // All landed before the hand-over covers the table.
  await expectLandedOn(
    page,
    [3, 4, 5, 6].map((index) => hand.getByRole('button').nth(index)),
  );
});

for (const players of [2, 4]) {
  test(`a caught opponent's cards fly to them, with ${players} players`, async ({ page }) => {
    const { hands } = matchWith(players, {}).state;
    hands[1] = [number('last', 1)];
    await open(page, matchWith(players, { hands, catchable: 1 }));
    await page.getByRole('button', { name: strings.table.catchPlayer('Rani') }).click();
    await expect.poll(async () => (await landings(page)).length).toBe(defaultRules.callPenalty);
    await expectLanded(page);
    // In the fan every card has its own place; with more opponents they all go to the avatar.
    const avatar = page.locator('[data-seat="1"] > :first-child');
    const fan = [1, 2].map((index) => page.locator(`[data-back="${index}"]`));
    await expectLandedOn(page, players === 2 ? fan : [avatar, avatar]);
  });
}
