import type { Page } from '@playwright/test';
import { apply, createGame, defaultRules, type Card, type GameState } from '@siji/engine';
import { matchTime } from '@siji/protocol';
import { localGamePath } from '../src/lib/routes';
import type { LocalMatch } from '../src/transport/local';

export const number = (id: string, value: number): Card => ({
  id,
  color: 'laut',
  face: { kind: 'number', value },
});

// A match in the middle of seat 0's turn, with koral on the table and nothing in hand that fits.
export function matchWith(players: number, change: Partial<GameState>): LocalMatch {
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
  const matchLeft = matchTime(state.rules) ?? undefined;
  return { names, state, shownSeat: 0, matchLeft };
}

// Opens the app on a match saved on this device.
export async function resume(page: Page, match: LocalMatch) {
  await page.addInitScript(
    (saved) => localStorage.setItem('siji:local-match', saved),
    JSON.stringify(match),
  );
  await page.goto(localGamePath);
}
