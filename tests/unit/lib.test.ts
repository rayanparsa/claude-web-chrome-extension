import { describe, expect, it, vi } from 'vitest';
import { countWords, decide } from '../../src/direction';
import { toPersianDigits } from '../../src/digits';
import { cssUrl, parseFontCss } from '../../src/fonts';
import { DEFAULTS, normalize } from '../../src/settings';
import { DEFAULT_INSTRUCTIONS } from '../../src/instructions';
import { unitsOf } from '../../src/dom';
import { tokenize } from '../../src/tokenize';

vi.stubGlobal('browser', {});
const { buildCss } = await import('../../src/css');
const dir = (text: string, persian: boolean) => decide(countWords(text), persian);

describe('direction', () => {
  it('keeps Persian lines RTL when they start with English', () => {
    expect(dir('Trigger: آلرت، event یا زمان‌بندی', true)).toBe('rtl');
    expect(dir('Action: اسکریپت، playbook یا API call', true)).toBe('rtl');
    expect(dir('Docker یک ابزار برای اجرای برنامه است', false)).toBe('rtl');
  });
  it('keeps English LTR, even inside a Persian message', () => {
    expect(dir('The rule engine runs outside the target cluster.', true)).toBe('ltr');
    expect(dir('The Persian word سلام means hello in English', true)).toBe('ltr');
  });
  it('counts a word with a zero-width non-joiner once and ignores digits', () => {
    expect(countWords('می‌شود ۱۲۳ 45')).toEqual({ rtl: 1, ltr: 0 });
  });
  it('follows the message when there are no letters', () => {
    expect(dir('123', true)).toBe('rtl');
    expect(dir('123', false)).toBeNull();
  });
});

describe('digits', () => {
  it.each([
    ['حدود 60 روز', 'حدود ۶۰ روز'],
    ['1,000 تومان', '۱,۰۰۰ تومان'],
    ['سال 2027.', 'سال ۲۰۲۷.'],
  ])('converts %s', (a, b) => expect(toPersianDigits(a)).toBe(b));
  it.each(['S3', 'v1.2', 'TLS 1.3', '10.0.0.1', '90d', '1,000x', 'k8s', 'a-1'])('leaves %s alone', (s) =>
    expect(toPersianDigits(s)).toBe(s));
});

describe('units', () => {
  it('judges lists and tables as a whole and skips code', () => {
    document.body.innerHTML =
      '<div id="r"><p>a</p><ul><li><p>b</p></li></ul><table><tr><td>c</td></tr></table><div><pre><p>x</p></pre></div></div>';
    expect(unitsOf(document.querySelector('#r')!).map((e) => e.tagName)).toEqual(['P', 'UL', 'TABLE']);
  });
});

describe('settings', () => {
  it('repairs invalid values', () => {
    const s = normalize({ fontSize: 999, direction: 'x', textFont: '"};body{', codeTheme: 'toString', chatWidth: 'a' });
    expect(s).toMatchObject({ fontSize: 26, direction: 'auto', textFont: 'Vazirmatn', codeTheme: 'github', chatWidth: DEFAULTS.chatWidth });
  });
  it('accepts anything', () => expect(normalize(null)).toEqual(DEFAULTS));
});

describe('fonts', () => {
  it('encodes the family', () => expect(cssUrl('Noto Sans Arabic')).toContain('family=Noto+Sans+Arabic:400'));
  it('merges the repeated file of a variable font into a weight range', () => {
    const face = (w: number) =>
      `/* arabic */\n@font-face {\n font-weight: ${w};\n src: url(https://fonts.gstatic.com/v.woff2) format('woff2');\n unicode-range: U+0600-06FF;\n}`;
    expect(parseFontCss([400, 500, 700].map(face).join('\n')).map((f) => f.weight)).toEqual(['400 700']);
  });
  it('keeps known subsets served by Google only', () => {
    const face = (subset: string, host: string) =>
      `/* ${subset} */\n@font-face {\n font-weight: 100 900;\n src: url(https://${host}/a.woff2) format('woff2');\n unicode-range: U+0600-06FF;\n}`;
    const css = [face('arabic', 'fonts.gstatic.com'), face('cyrillic', 'fonts.gstatic.com'), face('latin', 'evil.test')].join('\n');
    expect(parseFontCss(css)).toEqual([
      { subset: 'arabic', url: 'https://fonts.gstatic.com/a.woff2', weight: '100 900', unicodeRange: 'U+0600-06FF' },
    ]);
  });
});

describe('tokenize', () => {
  it('returns correct offsets', () => {
    const code = '# گواهی\necho "hi"';
    const parts = tokenize(code, 'bash').map((s) => [code.slice(s.start, s.end), s.token]);
    expect(parts).toContainEqual(['# گواهی', 'comment']);
    expect(parts).toContainEqual(['"hi"', 'string']);
  });
  it('colors shell commands and flags, but not continued lines or strings', () => {
    const code = 'kubectl get pods -o wide | grep -v "a | b" \\\n  web\nFOO=1 make';
    const parts = tokenize(code, 'bash').map((s) => [code.slice(s.start, s.end), s.token]);
    expect(parts).toEqual(expect.arrayContaining([['kubectl', 'function'], ['-o', 'variable'], ['grep', 'function']]));
    expect(parts.map(([t]) => t)).not.toEqual(expect.arrayContaining(['web']));
    expect(parts.map(([t]) => t)).not.toEqual(expect.arrayContaining(['b']));
  });
  it('knows PromQL and Terraform', () => {
    expect(tokenize('time() < 14', 'promql').map((s) => s.token)).toEqual(['function', 'number']);
    expect(tokenize('resource "a" "b" {}', 'terraform')[0]?.token).toBe('keyword');
  });
  it('ignores unknown languages', () => expect(tokenize('abc', 'nope')).toEqual([]));
});

describe('css', () => {
  it('is empty when disabled', () => expect(buildCss({ ...DEFAULTS, enabled: false })).toBe(''));
  it('has no broken values', () => expect(buildCss(DEFAULTS)).not.toMatch(/undefined|NaN|\[object/));
});

it('has no em dash in the instructions', () => expect(DEFAULT_INSTRUCTIONS).not.toContain('\u2014'));
