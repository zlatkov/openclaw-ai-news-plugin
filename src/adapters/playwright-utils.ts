import { chromium } from "playwright-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import type { Page, BrowserContext, Browser } from "playwright";

// Register the stealth plugin once
chromium.use(StealthPlugin());

/**
 * Opens a stealth Playwright browser, runs `fn(page)`, then closes everything.
 * Caller receives the return value of `fn`.
 */
export async function withStealthPage<T>(
  fn: (page: Page) => Promise<T>
): Promise<T> {
  let browser: Browser | null = null;
  let context: BrowserContext | null = null;
  try {
    browser = await chromium.launch({ headless: true });
    context = await browser.newContext({
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
        "(KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
      locale: "en-US",
      timezoneId: "America/New_York",
      viewport: { width: 1280, height: 800 },
    });
    const page = await context.newPage();
    return await fn(page);
  } finally {
    await context?.close().catch(() => undefined);
    await browser?.close().catch(() => undefined);
  }
}
