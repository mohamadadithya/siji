# Siji

[![CI](https://github.com/mohamadadithya/siji/actions/workflows/ci.yml/badge.svg)](https://github.com/mohamadadithya/siji/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/mohamadadithya/siji?label=Siji%20Host)](https://github.com/mohamadadithya/siji/releases/latest)
[![Release Siji Host](https://github.com/mohamadadithya/siji/actions/workflows/release-android.yml/badge.svg)](https://github.com/mohamadadithya/siji/actions/workflows/release-android.yml)
[![Android 8+](https://img.shields.io/badge/Android-8%2B-3DDC84?logo=android&logoColor=white)](https://github.com/mohamadadithya/siji/releases/latest/download/siji-host.apk)
[![License: AGPL-3.0](https://img.shields.io/github/license/mohamadadithya/siji)](LICENSE)
[![Svelte 5](https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white)](https://svelte.dev)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com)

A fast card game for two to ten players, in the browser. Match a card by color or number, shout "Siji!" when you hold your last card, and empty your hand first. The interface is in Indonesian.

**Play now: [siji.mohamadadithya.workers.dev](https://siji.mohamadadithya.workers.dev)** · [Download Siji Host](https://siji.mohamadadithya.workers.dev/unduh)

![Siji home screen](apps/web/public/og.png)

## Ways to play

- **Online room:** one player creates a room and shares a 5-letter code, link, or QR code. Up to ten players join from their own phones, on the same Wi-Fi or across networks. Others can watch without a seat.
- **Offline with an Android phone:** the Siji Host app turns one Android phone (8 or later) into the server and, if needed, a local hotspot. Other phones, iPhones included, scan two QR codes and play in their browser. No internet or laptop needed. [Download the APK](https://github.com/mohamadadithya/siji/releases/latest/download/siji-host.apk) from the latest release.
- **Offline on a LAN:** a laptop runs the server with `pnpm lan`, and phones on the same Wi-Fi or hotspot open the address or QR code it prints. No internet needed.
- **One device:** two to ten players share one phone, with a hand-over screen between turns so no one sees another player's cards.

## Features

- House rules chosen by the room creator: stacking +2 and +4, challenging a wild +4, drawing until a card fits, 7-0 hand swaps, starting hand size, points target, and the penalty for forgetting "Siji!".
- Team play: two teams of two to five, seated alternately.
- Room chat with quick messages. In team play, only your own team reads what you write.
- A final ranking for everyone once the match is over.
- An optional truth-or-challenge card for whoever comes last, from 60 original cards for all ages.
- Three match lengths: one round, best of three, or first to a points target. One round can have a time limit of 5, 10, or 15 minutes; when it runs out, the fewest points left in hand win.
- An optional turn timer, and a two-minute pause when a player's connection drops. A reload or reconnect returns the player to the same seat.
- Spectators for online rooms, who never see anyone's cards until the round is over.
- Siji Host shows the active rooms and their players, lets the host watch a running match, and updates itself from the latest GitHub release.
- Keyboard play on laptops, touch targets of at least 44 px, colors that pass WCAG 2.2 AA, and reduced motion when the system asks for it.

## How it works

The rules live in a pure TypeScript engine with no dependencies, clock, or randomness of its own. The online server and the single-device mode run the same engine. Clients only send intents; the server validates every message, decides the outcome, and sends each player a view without other players' cards. Each room is one Cloudflare Durable Object, and its state is saved to SQLite before the server replies.

The offline modes share one room core (`apps/lan/src/host.ts`), written as events in and commands out, with no sockets, timers, or crypto of its own. The Node LAN server wraps it with `ws`. Siji Host runs the same core, bundled to about 24 KB, in a hidden Android WebView, while Java handles HTTP, WebSockets (NanoHTTPD), timers, and the hotspot. Every mode serves the same web app.

| Path                | What it is                                                      |
| ------------------- | --------------------------------------------------------------- |
| `packages/engine`   | Game rules, state, and per-player views                         |
| `packages/protocol` | Message schemas shared by client and server (Valibot)           |
| `packages/bot`      | Moves of the bots, from a player's view only                    |
| `apps/room`         | Cloudflare Worker: room server (PartyServer) and static hosting |
| `apps/web`          | Svelte 5 web app                                                |
| `apps/lan`          | Room core for offline play, and its Node.js LAN server (`ws`)   |
| `apps/android`      | Siji Host: Java Android app, built without Gradle               |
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
| `pnpm android`  | Builds the Siji Host APK, signed with the debug key                           |

## Deployment

One Cloudflare Worker serves the web app and the rooms.

```sh
pnpm --filter @siji/room exec wrangler login
SITE_URL=https://your-domain.example pnpm release
```

`SITE_URL` gives link previews a full image address.

### Siji Host releases

`pnpm android` needs JDK 17 and the Android SDK with platform `android-37.1` and build-tools 37.0.0 (in `~/Library/Android/sdk` or `ANDROID_HOME`). It writes `apps/android/build/siji-host.apk`.

To release, raise `versionCode` and `versionName` in `apps/android/build.sh`, commit, then push a matching tag:

```sh
git tag v1.2 && git push origin v1.2
```

The `release-android.yml` workflow builds the APK, signs it with the release key, and attaches it to a GitHub Release twice: as `siji-host-<version>.apk` and as `siji-host.apk`, the fixed name the download page and the in-app updater use. It needs the repository secrets `SIJI_KEYSTORE_BASE64` (the keystore in base64) and `SIJI_KEY_PASS`. Every update must be signed with the same key, or Android refuses to install it over the old one.

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, the rules the code keeps, tests, and pull requests. Report security problems privately, as [SECURITY.md](SECURITY.md) explains.

## Credits

- Fonts: [Baloo 2](https://fonts.google.com/specimen/Baloo+2) and [Figtree](https://fonts.google.com/specimen/Figtree), under the SIL Open Font License, through Fontsource.
- The music and jingles in `apps/web/src/assets/music` are synthesized by `apps/web/scripts/music.mjs` in this repository.
- The "Siji!" voice (`apps/web/src/assets/siji.mp3`) was generated with AI tools (Magnific, using an ElevenLabs model).

Siji is an original game and is not affiliated with any other card game or its publisher.

## License

Copyright (C) 2026 Mohamad Adithya

Siji is free software under the [GNU Affero General Public License v3.0](LICENSE). You may use, change, and share it, but if you share a changed version, or run one as a website or server that others use, you must offer its source code under the same license.

The license covers the code and art in this repository, not the name "Siji" or its logo: a changed version must use a different name. Third-party software and fonts keep their own licenses, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
