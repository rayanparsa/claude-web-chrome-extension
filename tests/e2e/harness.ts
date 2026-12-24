import { chromium, type BrowserContext, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Uses the installed Chrome with an empty temporary profile. Branded Chrome
 * ignores --load-extension, so the build is loaded over the DevTools protocol.
 */
export async function launch(): Promise<{ context: BrowserContext; id: string; reload: () => Promise<void> }> {
  const context = await chromium.launchPersistentContext('', {
    channel: 'chrome',
    headless: true,
    viewport: { width: 1280, height: 800 },
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--enable-unsafe-extension-debugging'],
  });
  const cdp = await context.browser()!.newBrowserCDPSession();
  // Loading the same folder again does what the reload icon does.
  const load = async () =>
    (await cdp.send('Extensions.loadUnpacked' as never, {
      path: path.resolve('.output/chrome-mv3'),
    } as never)) as { id: string };
  const { id } = await load();
  const html = await readFile('tests/e2e/fixture.html', 'utf8');
  // Nothing in these tests reaches the real site. The CSP is stricter than its own.
  await context.route('https://claude.ai/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      headers: { 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'none'" },
      body: html,
    }),
  );
  return { context, id, reload: async () => void (await load()) };
}

export async function openChat(context: BrowserContext, route = '/chat/test'): Promise<Page> {
  const page = await context.newPage();
  await page.goto(`https://claude.ai${route}`);
  await page.waitForSelector('[data-rast-toggle]', { state: 'attached' });
  return page;
}
