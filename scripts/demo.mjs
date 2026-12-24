// Records store/demo.gif from the test page. Needs a build and ffmpeg.
import { execFileSync } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { launch, openChat } from '../tests/e2e/harness.ts';

const { context, id } = await launch();
const popup = await context.newPage();
await popup.setViewportSize({ width: 360, height: 560 });
await popup.goto(`chrome-extension://${id}/popup.html`);
const chat = await openChat(context);
const stage = await context.newPage();
const dir = await mkdtemp(path.join(tmpdir(), 'rast-demo-'));
const frames = [];

const uri = (png) => `data:image/png;base64,${png.toString('base64')}`;
async function frame(caption, seconds, withPopup = false) {
  await chat.waitForTimeout(350);
  const page = uri(await chat.screenshot());
  const panel = withPopup ? `<img src="${uri(await popup.screenshot())}" style="position:absolute;top:10px;right:16px;border-radius:12px;box-shadow:0 10px 40px #0007">` : '';
  await stage.setContent(`<body style="margin:0;position:relative;overflow:hidden"><img src="${page}" style="display:block">${panel}
    <div style="position:absolute;inset:auto 0 0;padding:15px;background:#0f766e;color:#fff;font:600 22px system-ui;text-align:center">${caption}</div></body>`);
  const file = path.join(dir, `${frames.length}.png`);
  await stage.screenshot({ path: file });
  frames.push({ file, seconds });
}
const toggle = (key) => popup.locator(`[data-key="${key}"]`).click();
const status = (text) => popup.locator('#textFont-status', { hasText: text }).waitFor();

await status('Vazirmatn is active.');
await toggle('enabled');
await frame('Before: English words pull Persian lists and tables to the left', 3);
await toggle('enabled');
await frame('After: lists, tables and digits read the Persian way', 3.2);
await popup.locator('#textFont').click();
await frame('Pick a Persian font', 1.8, true);
await popup.locator('#textFont-list [role=option]', { hasText: 'Noto Naskh Arabic' }).click();
await status('Noto Naskh Arabic is active.');
await frame('Pick a Persian font', 2.2, true);
await popup.locator('#textFont').fill('Vazirmatn');
await popup.keyboard.press('Enter');
await status('Vazirmatn is active.');
await popup.click('#tab-code');
await popup.locator('#themes').selectOption('dracula');
await frame('Choose a code theme', 2.2, true);
await popup.locator('#themes').selectOption('github');
await popup.click('#tab-read');
await toggle('focusMode');
await frame('Focus mode hides the sidebar', 2);
await toggle('focusMode');
await chat.evaluate(() => (document.documentElement.dataset.mode = 'dark'));
await frame('Follows dark mode', 2.4);
await context.close();

// The last frame is listed twice because ffmpeg ignores its duration otherwise.
const list = [...frames, frames.at(-1)].map((f) => `file '${f.file}'\nduration ${f.seconds}`).join('\n');
await writeFile(path.join(dir, 'list.txt'), list);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'list.txt'),
  '-vf', 'scale=1000:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
  '-fps_mode', 'vfr', '-loop', '0', 'store/demo.gif']);
console.log(`${frames.length} frames in ${dir}`);
