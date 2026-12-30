// Renders the PNG images the site needs into public/: the home-screen icon (180 px) and the
// link preview (1200 × 630). Both come from the running app, so they match it. Run the dev
// server first (pnpm dev), then: SITE_URL=<public address> pnpm --filter @siji/web site-images
// [http://localhost:5173]. SITE_URL puts the site's address on the preview.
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

// The link preview: an invitation to play, drawn on the app's own page so it has the app's
// fonts, colors, card art and text. Vite serves the TypeScript modules to the page as is.
const preview = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await preview.goto(base);
await preview.evaluate(async (siteUrl) => {
  const { strings } = await import('/src/strings.ts');
  const { cardSvg } = await import('/src/cards/svg.ts');
  const text = strings.share;
  const cards = [
    { suit: 'laut', face: 'reverse', left: 0, top: 120, turn: -16 },
    { suit: 'koral', face: '1', left: 120, top: 60, turn: -4 },
    { suit: 'plum', face: 'draw2', left: 240, top: 90, turn: 10 },
    { suit: 'wild', face: 'wild', left: 340, top: 170, turn: 22 },
  ];
  const fan = cards
    .map(
      (card) =>
        `<div style="position:absolute;left:${card.left}px;top:${card.top}px;width:300px;rotate:${card.turn}deg;filter:drop-shadow(0 14px 18px rgb(35 18 58 / 0.25))">${cardSvg(card.suit, card.face)}</div>`,
    )
    .join('');
  const points = text.points
    .map(
      (point) =>
        `<li style="display:flex;align-items:center;gap:12px"><span style="width:14px;height:14px;border-radius:50%;background:var(--ink)"></span>${point}</li>`,
    )
    .join('');
  const host = siteUrl ? new URL(siteUrl).host : '';
  document.body.innerHTML = `
    <div style="position:fixed;inset:0;overflow:hidden;background:repeating-linear-gradient(90deg,var(--warung) 0 106px,color-mix(in srgb,var(--warung) 93%,var(--ink)) 106px 112px);font-family:var(--font-body);color:var(--ink)">
      <div style="position:absolute;left:900px;top:330px;width:2400px;height:2400px;translate:-50% -50%;background:repeating-conic-gradient(var(--warung-light) 0deg 9deg, transparent 9deg 24deg);mask:radial-gradient(closest-side, #000 20%, transparent 70%)"></div>
      <div style="position:absolute;inset:0 0 auto;height:60px;background:repeating-linear-gradient(90deg,var(--terpal) 0 60px,var(--white) 60px 120px);mask:linear-gradient(#000 0 0) top/100% 30px no-repeat,radial-gradient(circle at 50% 0,#000 30px,transparent 0) bottom left/60px 30px repeat-x"></div>
      <div style="position:absolute;left:64px;top:84px;width:560px;display:flex;flex-direction:column;gap:18px">
        <div class="painted" style="font-family:var(--font-heading);font-weight:800;font-size:132px;line-height:110px">${strings.title}</div>
        <div style="font-family:var(--font-heading);font-weight:800;font-size:54px;line-height:58px">${text.headline}</div>
        <ul style="margin:4px 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px;font-weight:600;font-size:28px;line-height:36px">${points}</ul>
        <div style="margin-top:14px;display:flex;align-items:center;gap:20px">
          <span style="display:inline-flex;align-items:center;height:76px;padding:0 40px;border:4px solid var(--ink);border-radius:16px;box-shadow:0 5px 0 var(--ink);white-space:nowrap;background:var(--kunyit);font-family:var(--font-heading);font-weight:800;font-size:34px">${text.action}</span>
          <span style="font-weight:700;font-size:24px">${host}</span>
        </div>
      </div>
      <div style="position:absolute;left:600px;top:44px;width:600px;height:610px">${fan}</div>
    </div>`;
  await document.fonts.ready;
}, process.env.SITE_URL ?? '');
await preview.waitForTimeout(300);
await preview.screenshot({ path: new URL('og.png', out).pathname });

await browser.close();
