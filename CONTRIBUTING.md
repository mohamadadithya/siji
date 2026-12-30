# Contributing to Siji

Thanks for helping. Issues and pull requests are welcome, from typo fixes to new rules.

## Before you start

- For a bug, open an issue with the steps to reproduce it, the mode (online room, one device, LAN, or Siji Host), and the phone or browser.
- For a new feature or a rule change, open an issue first. The design in `docs/desain-teknis.md` decides how the game behaves, and changes to it are agreed before code is written.
- The design notes in `docs` are in Indonesian. Code, comments, test names, error messages, and commit messages are in English.

## Setup

Requires Node 24 and pnpm 12. Run every command from the repository root.

```sh
pnpm install
pnpm dev        # web on http://localhost:5173, room server on http://localhost:8787
```

Open the web address only: Vite forwards `/api` and `/parties` to the room server.

Siji Host (`apps/android`) also needs JDK 17 and the Android SDK with platform `android-37.1` and build-tools 37.0.0. Build it with `pnpm android`.

## Rules the code keeps

These hold everywhere, and review checks them:

- `packages/engine` stays pure: no dependencies, `Date`, `Math.random`, timers, or I/O. Randomness comes only from `rngState`.
- Clients send intents only. The server validates every message and decides every outcome.
- A `PlayerView` never holds another player's cards, the deck, or `bluff`. The one exception is `revealed`, in the `roundOver` and `matchOver` phases, for the results screen.
- Room state is saved to SQLite before the server replies to a move.
- The UI talks only to the `Transport` interface and does not know which mode is running.
- Code that uses PartyServer lives in one adapter file.
- All UI text lives in `apps/web/src/strings.ts`, never in components.
- Colors come only from tokens in `apps/web/src/tokens.css`, and every pair passes WCAG 2.2 AA: 4.5:1 for text, 3:1 for components and focus indicators. `apps/web/src/contrast.test.ts` checks them.
- Touch targets are at least 44 px, every action works from the keyboard, and `prefers-reduced-motion` is respected.
- No names, logos, or card art of other card games or their publishers, anywhere in code, UI, metadata, or assets.

## Code style

- Follow the patterns already in the code before adding new ones.
- Names say what a thing is or does, without abbreviations.
- Return early instead of nesting. No nested ternaries.
- Keep one source for each rule, value, and type.
- No dead or commented-out code. Comments explain why, not what.
- `pnpm format` formats every file with Prettier.

## Tests

- Write a scenario test before changing a rule in `packages/engine`.
- Run the focused tests while you work, for example `pnpm test --project @siji/engine` or `pnpm exec vitest run packages/engine/test/rules.test.ts`.
- `pnpm test` runs every Vitest test, including 10,000 random matches (about a minute).
- `pnpm test:e2e` plays full matches in Playwright on a 390 × 844 screen (about 7 minutes). Run it when you change screens or the protocol.
- For a UI change, check it in a browser at phone and desktop widths.

## Pull requests

1. Branch from `main`.
2. Keep each pull request to one change.
3. Write commit messages in the Conventional Commits style, for example `feat: ...`, `fix: ...`, or `docs: ...`.
4. Run `pnpm check` and `pnpm test`. Both must pass.
5. When a choice is not covered by the docs, pick the simplest option and record it in `docs/keputusan.md`.
6. Describe what changed and how you checked it. Add screenshots for UI changes.

## License

By contributing, you agree that your contributions are licensed under the [GNU Affero General Public License v3.0](LICENSE).
