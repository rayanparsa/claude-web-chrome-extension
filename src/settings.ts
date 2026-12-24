import { DEFAULT_INSTRUCTIONS } from './instructions';
import { CODE_THEMES, type CodeThemeId } from './themes';

export type DirectionMode = 'auto' | 'rtl' | 'off';

export interface Settings {
  enabled: boolean;
  direction: DirectionMode;
  /** Google Fonts family, or '' to keep Claude's own font. */
  textFont: string;
  /** Also use the text font for Latin letters, not only for Persian. */
  fontForLatin: boolean;
  fontSize: number;
  lineHeight: number;
  blockGap: number;
  persianDigits: boolean;
  chatWidth: number;
  polish: boolean;
  focusMode: boolean;
  codeTheme: CodeThemeId;
  codeFont: string;
  codeSize: number;
  ligatures: boolean;
  codeWrap: boolean;
  lineNumbers: boolean;
  instructions: string;
  autoInsert: boolean;
}

export const DEFAULTS: Readonly<Settings> = Object.freeze({
  enabled: true,
  direction: 'auto',
  textFont: 'Vazirmatn',
  fontForLatin: false,
  fontSize: 16,
  lineHeight: 1.8,
  blockGap: 14,
  persianDigits: true,
  chatWidth: 860,
  polish: true,
  focusMode: false,
  codeTheme: 'github',
  codeFont: 'JetBrains Mono',
  codeSize: 14,
  ligatures: false,
  codeWrap: true,
  lineNumbers: true,
  instructions: DEFAULT_INSTRUCTIONS,
  autoInsert: false,
});

export const RANGES = {
  fontSize: [12, 26],
  lineHeight: [1.2, 2.6],
  blockGap: [4, 36],
  chatWidth: [600, 1600],
  codeSize: [10, 22],
} as const satisfies Partial<Record<keyof Settings, readonly [number, number]>>;

const FONT_NAME = /^[\p{L}\p{N} ]{1,60}$/u;

export function isFontName(name: string): boolean {
  return FONT_NAME.test(name) && name.trim() === name;
}

/** Turns anything read from storage into valid settings. */
export function normalize(input: unknown): Settings {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const out: Record<string, unknown> = { ...DEFAULTS };
  for (const [key, fallback] of Object.entries(DEFAULTS)) {
    const value = raw[key];
    if (typeof value !== typeof fallback) continue;
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) continue;
      const [min, max] = RANGES[key as keyof typeof RANGES];
      out[key] = Math.min(max, Math.max(min, value));
    } else {
      out[key] = value;
    }
  }
  const s = out as unknown as Settings;
  if (!['auto', 'rtl', 'off'].includes(s.direction)) s.direction = DEFAULTS.direction;
  if (!Object.hasOwn(CODE_THEMES, s.codeTheme)) s.codeTheme = DEFAULTS.codeTheme;
  if (s.textFont && !isFontName(s.textFont)) s.textFont = DEFAULTS.textFont;
  if (s.codeFont && !isFontName(s.codeFont)) s.codeFont = DEFAULTS.codeFont;
  return s;
}
