// Renders the PNG images the site needs into public/: the home-screen icon (180 px) and the
// link preview (1200 × 630). Both come from the running app, so they match it. Run the dev
// server first (pnpm dev), then: pnpm --filter @siji/web site-images [http://localhost:5173]
import { chromium } from '@playwright/test';

const base = process.argv[2] ?? 'http://localhost:5173';
const out = new URL('../public/', import.meta.url);
const browser = await chromium.launch();

const page = await browser.newPage({ viewport: { width: 180, height: 180 } });
await page.goto(base);
const kunyit = await page.evaluate(() =>
  getComputedStyle(document.documentElement).getPropertyValue('--kunyit').trim(),
);
await page.setContent(
  `<body style="margin:0;display:grid;place-items:center;height:100vh;background:${kunyit}">` +
    `<img src="${base}/favicon.svg" width="150" height="150"></body>`,
);
await page.waitForLoadState('networkidle');
await page.screenshot({ path: new URL('apple-touch-icon.png', out).pathname });

// The home screen as a laptop shows it.
const preview = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await preview.emulateMedia({ reducedMotion: 'reduce' });
await preview.goto(base);
await preview.evaluate(() => document.fonts.ready);
await preview.waitForTimeout(500);
await preview.screenshot({ path: new URL('og.png', out).pathname });

await browser.close();
