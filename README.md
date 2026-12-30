# Siji

A fast card game for two to four players, in the browser. Match a card by color or number, shout "Siji!" when you hold your last card, and empty your hand first. The interface is in Indonesian.

## Ways to play

- **Online room:** one player creates a room and shares a 5-letter code, link, or QR code. Up to four players join from their own phones, on the same Wi-Fi or across networks. Others can watch without a seat.
- **Offline on a LAN:** a laptop runs the server with `pnpm lan`, and phones on the same Wi-Fi or hotspot open the address or QR code it prints. No internet needed.
- **One device:** two to four players share one phone, with a hand-over screen between turns so no one sees another player's cards.

## Features

- House rules chosen by the room creator: stacking +2 and +4, challenging a wild +4, drawing until a card fits, 7-0 hand swaps, starting hand size, points target, and the penalty for forgetting "Siji!".
- Three match lengths: one round, best of three, or first to a points target.
- An optional turn timer, and a two-minute pause when a player's connection drops. A reload or reconnect returns the player to the same seat.
- Spectators for online rooms, who never see anyone's cards until the round is over.
- Keyboard play on laptops, touch targets of at least 44 px, colors that pass WCAG 2.2 AA, and reduced motion when the system asks for it.

## How it works

The rules live in a pure TypeScript engine with no dependencies, clock, or randomness of its own. The online server and the single-device mode run the same engine. Clients only send intents; the server validates every message, decides the outcome, and sends each player a view without other players' cards. Each room is one Cloudflare Durable Object, and its state is saved to SQLite before the server replies.

| Path                | What it is                                                      |
| ------------------- | --------------------------------------------------------------- |
| `packages/engine`   | Game rules, state, and per-player views                         |
| `packages/protocol` | Message schemas shared by client and server (Valibot)           |
| `apps/room`         | Cloudflare Worker: room server (PartyServer) and static hosting |
| `apps/web`          | Svelte 5 web app                                                |
| `apps/lan`          | Node.js server for offline play on a local network (`ws`)       |
| `docs`              | Design, decisions, and task list (Indonesian)                   |

Stack: pnpm workspaces, TypeScript (strict), Svelte 5 and Vite, Cloudflare Workers and Durable Objects with PartyServer and PartySocket, Valibot, Vitest, fast-check, and Playwright.

## Development

Requires Node 24 and pnpm 12. Run commands from the repository root.

```sh
pnpm install
pnpm dev        # web on http://localhost:5173, room server on http://localhost:8787
```

| Command         | What it does                                                                  |
| --------------- | ----------------------------------------------------------------------------- |
| `pnpm test`     | All Vitest tests, including 10,000 random matches; room tests run in workerd  |
| `pnpm check`    | ESLint, Prettier check, and type checks for every package                     |
| `pnpm test:e2e` | Playwright plays full matches on a 390 × 844 screen, on one device and online |
| `pnpm build`    | Builds the web app, then bundles the Worker with a dry-run deploy             |
| `pnpm format`   | Formats every file                                                            |
| `pnpm lan`      | Builds the web app and starts the offline LAN server on port 3000             |

## Deployment

One Cloudflare Worker serves the web app and the rooms.

```sh
pnpm --filter @siji/room exec wrangler login
SITE_URL=https://your-domain.example pnpm release
```

`SITE_URL` gives link previews a full image address.

## Credits

- Fonts: [Baloo 2](https://fonts.google.com/specimen/Baloo+2) and [Figtree](https://fonts.google.com/specimen/Figtree), under the SIL Open Font License, through Fontsource.
- The "Siji!" voice and the win and lose jingles in `apps/web/src/assets` were generated with AI tools (Magnific, using ElevenLabs models).

Siji is an original game and is not affiliated with any other card game or its publisher.

## License

[MIT](LICENSE)
