import { expect, test } from '@playwright/test';
import { launch, openChat } from './harness';

test('reloading the extension cleans up open tabs without errors', async () => {
  const { context, reload } = await launch();
  const chat = await openChat(context);
  const errors: string[] = [];
  chat.on('pageerror', (e) => errors.push(e.message));
  const width = () => chat.locator('form').evaluate((e) => Math.round(e.getBoundingClientRect().width));
  expect(await width()).toBe(860);

  await reload();
  // Any page activity makes the orphaned script notice that it was replaced.
  await chat.evaluate(() => document.querySelector('.standard-markdown')!.append(document.createElement('p')));
  await chat.waitForTimeout(800);
  await chat.evaluate(() => document.querySelector('.standard-markdown')!.append(document.createElement('p')));
  await chat.waitForTimeout(400);

  expect(errors).toEqual([]);
  await expect(chat.locator('[data-rast-toggle], [data-rast-dir], [data-rast-lines]')).toHaveCount(0);
  await expect(chat.locator('#p1')).toContainText('90 روز');
  expect(await width()).toBe(768);

  await chat.reload();
  await expect(chat.locator('[data-rast-toggle]').first()).toBeAttached();
  expect(errors).toEqual([]);
  await context.close();
});
