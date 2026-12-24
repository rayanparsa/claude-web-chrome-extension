// Composes Chrome Web Store images from store/preview (made by the browser tests).
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const uri = async (file, type) => `data:${type};base64,${(await readFile(file)).toString('base64')}`;
const icon = await uri('src/icon.svg', 'image/svg+xml');
const shot = Object.fromEntries(
  await Promise.all(
    ['popup-read', 'popup-code', 'popup-claude'].map(async (n) => [n, await uri(`store/preview/${n}.png`, 'image/png')]),
  ),
);
const base = 'margin:0;display:flex;align-items:center;justify-content:center;background:#0f766e;color:#fff;font-family:system-ui';
const images = [
  ['settings-1280x800', 1280, 800, `<body style="${base};gap:32px">${Object.values(shot).map((s) => `<img src="${s}" width="360" style="border-radius:14px;box-shadow:0 12px 40px #0006">`).join('')}</body>`],
  ['promo-440x280', 440, 280, `<body style="${base};gap:20px"><img src="${icon}" width="92" style="border-radius:22px;outline:2px solid #fff5"><div><div style="font-size:42px;font-weight:700">Rast</div><div style="font-size:17px">Persian, set right</div></div></body>`],
];
const browser = await chromium.launch({ channel: 'chrome' });
for (const [name, width, height, html] of images) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(html);
  await page.screenshot({ path: `store/${name}.png` });
}
await browser.close();
