import { cssUrl, parseFontCss, type FontFile } from './fonts';
import { isFontName } from './settings';

// Runs in the background worker: the page's own CSP would block these requests.
const CACHE = 'rast-fonts-v1';

/** Resolves to null on any failure: Google's error replies lack CORS headers, so fetch() throws on them. */
async function cachedFetch(url: string): Promise<Response | null> {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(url);
  if (hit) return hit;
  try {
    const res = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!res.ok) return null;
    await cache.put(url, res.clone());
    return res;
  } catch {
    return null;
  }
}

async function fetchCss(family: string): Promise<string> {
  const res = await cachedFetch(cssUrl(family));
  if (res) return res.text();
  throw new Error(
    navigator.onLine ? `"${family}" was not found on Google Fonts.` : 'You are offline and this font is not saved yet.',
  );
}

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export async function fetchFont(family: string): Promise<FontFile[]> {
  if (!isFontName(family)) throw new Error('That is not a valid font name.');
  const sources = parseFontCss(await fetchCss(family));
  if (!sources.length) throw new Error(`"${family}" has no Persian or Latin letters.`);
  return Promise.all(
    sources.map(async ({ url, ...meta }) => {
      const file = await cachedFetch(url);
      if (!file) throw new Error('The font file could not be downloaded.');
      return { ...meta, data: toBase64(await file.arrayBuffer()) };
    }),
  );
}
