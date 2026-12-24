export type FontRole = 'text' | 'code';

export interface FontFile {
  subset: 'arabic' | 'latin' | 'latin-ext';
  weight: string;
  unicodeRange: string;
  /** woff2 bytes; base64 because extension messages are JSON. */
  data: string;
}
export type FontSource = Omit<FontFile, 'data'> & { url: string };

/**
 * Popular Google Fonts families. Each was checked for the Persian letters and
 * digits: some Arabic fonts, such as Tajawal and Readex Pro, lack them.
 */
export const TEXT_FONTS = [
  'Vazirmatn',
  'Estedad',
  'Noto Sans Arabic',
  'IBM Plex Sans Arabic',
  'Noto Naskh Arabic',
  'Cairo',
  'Rubik',
  'Google Sans',
  'Almarai',
  'Amiri',
] as const;

export const CODE_FONTS = [
  'JetBrains Mono',
  'Fira Code',
  'Roboto Mono',
  'IBM Plex Mono',
  'Source Code Pro',
  'Geist Mono',
  'Inconsolata',
  'DM Mono',
  'Space Mono',
  'Google Sans Code',
] as const;

/**
 * Uses the v1 endpoint on purpose: it returns the weights a family has, while
 * css2 rejects the whole request when one is missing, and Chrome logs that as
 * an extension error.
 */
export function cssUrl(family: string): string {
  const name = encodeURIComponent(family).replace(/%20/g, '+');
  return `https://fonts.googleapis.com/css?family=${name}:400,500,600,700&display=swap`;
}

const SUBSETS = new Set(['arabic', 'latin', 'latin-ext']);

function weightRange(a: string, b: string): string {
  const all = `${a} ${b}`.split(' ').map(Number);
  return `${Math.min(...all)} ${Math.max(...all)}`;
}

export function parseFontCss(css: string): FontSource[] {
  const out: FontSource[] = [];
  for (const [, subset = '', body = ''] of css.matchAll(
    /\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*\{([^}]*)\}/g,
  )) {
    const url = /url\((https:\/\/fonts\.gstatic\.com\/[^)\s]+)\)/.exec(body)?.[1];
    const weight = /font-weight:\s*([\d ]+);/.exec(body)?.[1]?.trim();
    const unicodeRange = /unicode-range:\s*([^;]+);/.exec(body)?.[1]?.trim();
    if (!SUBSETS.has(subset) || !url || !weight || !unicodeRange) continue;
    // A variable font repeats one file for every weight: keep it once, as a range.
    const same = out.find((f) => f.url === url && f.subset === subset);
    if (same) same.weight = weightRange(same.weight, weight);
    else out.push({ subset: subset as FontSource['subset'], url, weight, unicodeRange });
  }
  return out;
}
