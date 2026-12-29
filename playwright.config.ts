import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'apps/web/e2e',
  testMatch: '**/*.e2e.ts',
  timeout: 480_000,
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    // Card motion makes every tap wait for the card to settle; the long match would run out of time.
    reducedMotion: 'reduce',
  },
  webServer: [
    {
      command: 'pnpm --filter @siji/room exec wrangler dev --port 8787',
      port: 8787,
      reuseExistingServer: !process.env.CI,
    },
    {
      // The production build, served with the same proxy to the room Worker.
      command:
        'pnpm --filter @siji/web build && pnpm --filter @siji/web exec vite preview --port 4173 --strictPort',
      url: 'http://localhost:4173',
      reuseExistingServer: !process.env.CI,
    },
  ],
});
