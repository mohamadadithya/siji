import { test as base } from '@playwright/test';

export { expect, type Browser, type Page } from '@playwright/test';

// Playwright closes only the page it hands to a test. Every other window would stay open, playing
// its animations, until the worker ends: 22 of them took 2.5 GB.
export const test = base.extend<{ closeWindows: undefined }>({
  closeWindows: [
    async ({ browser }, use) => {
      await use(undefined);
      await Promise.all(browser.contexts().map((context) => context.close()));
    },
    { auto: true },
  ],
});
