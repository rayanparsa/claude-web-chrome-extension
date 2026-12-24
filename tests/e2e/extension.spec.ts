import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { launch, openChat } from './harness';

let context: BrowserContext;
let id: string;
let chat: Page;
let popup: Page;
const fontRequests: { url: string; ok: boolean }[] = [];

test.beforeAll(async () => {
  ({ context, id } = await launch());
  const isFont = (url: string) => /fonts\.(googleapis|gstatic)\.com/.test(url);
  context.on('response', (r) => isFont(r.url()) && fontRequests.push({ url: r.url(), ok: r.ok() }));
  context.on('requestfailed', (r) => isFont(r.url()) && fontRequests.push({ url: r.url(), ok: false }));
  popup = await context.newPage();
  await popup.setViewportSize({ width: 360, height: 560 });
  await popup.goto(`chrome-extension://${id}/popup.html`);
  chat = await openChat(context);
});
test.afterAll(() => context?.close());

const css = (selector: string, prop: string) =>
  chat.locator(selector).first().evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop);
const set = (key: string, on: boolean) => popup.locator(`[data-key="${key}"]`).evaluate((el, v) => {
  (el as HTMLInputElement).checked = v;
  el.dispatchEvent(new Event('input', { bubbles: true }));
}, on);

test('direction: list, table and text go RTL, English quote and code stay LTR', async () => {
  for (const s of ['#p1', '#list', '#list li', '#table', '[data-testid=user-message]']) expect(await css(s, 'direction'), s).toBe('rtl');
  for (const s of ['#quote', '#quote p', '#bash', '#bash code']) expect(await css(s, 'direction'), s).toBe('ltr');
  const x = (n: number) => chat.locator('#table tbody tr').first().locator('td').nth(n).evaluate((e) => e.getBoundingClientRect().x);
  expect(await x(0)).toBeGreaterThan(await x(2));
});

test('Persian digits are reversible and skip technical numbers', async () => {
  await expect(chat.locator('#p1')).toContainText('۹۰ روز با TLS 1.3');
  expect(await css('#list', 'list-style-type')).toBe('persian');
  await set('persianDigits', false);
  await expect(chat.locator('#p1')).toContainText('90 روز');
  await set('persianDigits', true);
  await expect(chat.locator('#p1')).toContainText('۹۰ روز');
});

test('fonts load from Google despite the page CSP', async () => {
  await expect.poll(() => chat.evaluate(() => [...document.fonts].map((f) => f.family.replace(/"/g, ''))), { timeout: 20_000 })
    .toEqual(expect.arrayContaining(['Rast Text', 'Rast Code']));
  expect(await css('#p1', 'font-family')).toMatch(/^"Rast Text", system-ui/);
  // Chrome lists every rejected request on the extension's Errors page.
  expect(fontRequests.some((r) => r.url.includes('JetBrains'))).toBe(true);
  expect(fontRequests.filter((r) => !r.ok)).toEqual([]);
});

test('code: highlighted without changing the DOM, numbered, wrapped', async () => {
  const names = await chat.evaluate(() => [...(CSS as any).highlights].filter(([, h]: any) => h.size).map(([n]: any) => n));
  expect(names).toEqual(expect.arrayContaining(['rast-comment', 'rast-string', 'rast-number']));
  expect(await chat.locator('#bash code').evaluate((e) => e.textContent!.startsWith('# گواهی داخل Secret\nkubectl get'))).toBe(true);
  expect(await chat.locator('#bash').getAttribute('data-rast-lines')).toMatch(/^1\n2\n+3$/);
  await expect.poll(() => chat.locator('#bash').evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
});

test('per-message button cycles direction', async () => {
  const button = chat.locator('[data-testid=message-actions] [data-rast-toggle]');
  await expect(button).toHaveText('Auto');
  expect(await button.evaluate((e) => (e.previousElementSibling as HTMLElement).dataset.testid)).toBe('action-bar-retry');
  await button.click();
  await expect(button).toHaveText('RTL');
  expect(await css('#quote', 'direction')).toBe('rtl');
  await button.click();
  expect(await css('#p1', 'direction')).toBe('ltr');
  await button.click();
  await expect(button).toHaveText('Auto');
  expect(await css('#p1', 'direction')).toBe('rtl');
});

test('streamed text is handled as it arrives', async () => {
  await chat.evaluate(() => {
    const p = document.createElement('p');
    p.id = 'new';
    p.textContent = 'Docker ';
    document.querySelector('.standard-markdown')!.append(p);
    setTimeout(() => (p.firstChild!.nodeValue = 'Docker یک ابزار برای 20 سرویس است'), 150);
  });
  await expect(chat.locator('#new')).toHaveText('Docker یک ابزار برای ۲۰ سرویس است');
  expect(await css('#new', 'direction')).toBe('rtl');
  await chat.locator('#new').evaluate((e) => e.remove());
});

test('composer follows the typed language', async () => {
  const box = chat.locator('[data-testid=chat-input]');
  await box.click();
  await chat.keyboard.insertText('Docker چیست و چطور کار می‌کند؟');
  await expect.poll(() => css('[data-testid=chat-input]', 'direction')).toBe('rtl');
  await chat.keyboard.press('ControlOrMeta+A');
  await chat.keyboard.insertText('What is Docker?');
  await expect.poll(() => css('[data-testid=chat-input]', 'direction')).toBe('ltr');
  await chat.keyboard.press('ControlOrMeta+A');
  await chat.keyboard.press('Backspace');
});

test('focus mode, width and the main switch', async () => {
  await set('focusMode', true);
  await expect(chat.locator('aside')).toBeHidden();
  await set('focusMode', false);
  await expect(chat.locator('aside')).toBeVisible();
  const width = (s: string) => chat.locator(s).first().evaluate((e) => Math.round(e.getBoundingClientRect().width));
  expect(await width('[data-testid=transcript-row]')).toBe(860);
  expect(await width('form')).toBe(860);
  await set('enabled', false);
  await expect(chat.locator('[data-rast-toggle]')).toHaveCount(0);
  await expect(chat.locator('[data-rast-dir], [data-rast-lines]')).toHaveCount(0);
  await expect(chat.locator('#p1')).toContainText('90 روز');
  expect(await width('form')).toBe(768);
  await set('enabled', true);
  await expect(chat.locator('[data-rast-toggle]').first()).toBeAttached();
});

test('instructions are inserted into new chats only, and only when enabled', async () => {
  const other = await openChat(context, '/new');
  await other.waitForTimeout(1200);
  await expect(other.locator('[data-testid=chat-input]')).toHaveText('');
  await set('autoInsert', true);
  await other.reload();
  await expect(other.locator('[data-testid=chat-input]')).toContainText('Formatting rules', { timeout: 5000 });
  await other.close();
  const old = await openChat(context, '/chat/other');
  await old.waitForTimeout(1200);
  await expect(old.locator('[data-testid=chat-input]')).toHaveText('');
  await old.close();
  await set('autoInsert', false);
});

test('font combo box: ten suggestions, filter, keyboard and typos', async () => {
  const input = popup.locator('#textFont');
  const options = popup.locator('#textFont-list [role=option]');
  const status = popup.locator('#textFont-status');
  const saved = () => popup.evaluate(async () => ((await (globalThis as any).chrome.storage.local.get('settings')).settings ?? {}).textFont);

  await input.click();
  await expect(options).toHaveCount(11); // ten fonts and the default
  await popup.screenshot({ path: 'store/preview/combo.png' });
  await options.filter({ hasText: 'Estedad' }).click();
  await expect(status).toHaveText('Estedad is active.', { timeout: 15_000 });
  await expect.poll(saved).toBe('Estedad');

  await input.fill('naskh');
  await expect(options.first()).toHaveText('Noto Naskh Arabic');
  await popup.keyboard.press('Escape');
  await expect(input).toHaveValue('Estedad');
  await input.fill('vaz');
  await input.blur();
  await expect(input).toHaveValue('Estedad');

  await input.fill('Definitely Not A Font');
  await popup.keyboard.press('Enter');
  await expect(status).toContainText('not found', { timeout: 15_000 });
  expect(await saved()).toBe('Estedad');

  await input.fill('Markazi Text');
  await popup.keyboard.press('Enter');
  await expect(status).toHaveText('Markazi Text is active.', { timeout: 15_000 });
  await input.fill('vaz');
  await popup.keyboard.press('Enter');
  await expect(status).toHaveText('Vazirmatn is active.', { timeout: 15_000 });
  await expect.poll(saved).toBe('Vazirmatn');
});

test('screenshots', async () => {
  await chat.waitForTimeout(500);
  await chat.mouse.move(0, 0);
  await chat.screenshot({ path: 'store/preview/light.png' });
  await chat.evaluate(() => (document.documentElement.dataset.mode = 'dark'));
  await chat.waitForTimeout(300);
  await chat.screenshot({ path: 'store/preview/dark.png' });
  await popup.setViewportSize({ width: 360, height: 560 });
  await popup.screenshot({ path: 'store/preview/popup-read.png' });
  await popup.locator('[data-key=direction]').click();
  await popup.waitForTimeout(200);
  await popup.screenshot({ path: 'store/preview/select.png' });
  await popup.keyboard.press('Escape');
  await popup.click('#tab-code');
  await popup.screenshot({ path: 'store/preview/popup-code.png' });
  await popup.click('#tab-claude');
  await popup.screenshot({ path: 'store/preview/popup-claude.png' });
});
