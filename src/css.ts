import { SEL } from './dom';
import { FACE } from './font-faces';
import type { Settings } from './settings';
import { CODE_THEMES, TOKENS, type Palette } from './themes';

const TEXT = `:is(${SEL.prose}, ${SEL.user}, ${SEL.composer})`;
const PRE = `${SEL.prose} pre`;
const CODE_BOX = `${SEL.prose} [role="group"]:has(pre)`;
const FLOW = ':is(p, ul, ol, li, blockquote, table, thead, tbody, tr, th, td, h1, h2, h3, h4, h5, h6)';
const HEADINGS = ':is(h1, h2, h3, h4, h5, h6)';

export const highlightName = (token: string) => `rast-${token}`;

function direction(s: Settings): string {
  const digits = s.persianDigits
    ? `[data-rast-dir="rtl"]:is(ol), [data-rast-dir="rtl"] ol { list-style-type: persian !important; }`
    : '';
  return `
[data-rast-dir="rtl"], [data-rast-dir="rtl"] ${FLOW} { direction: rtl !important; text-align: start !important; }
[data-rast-dir="ltr"], [data-rast-dir="ltr"] ${FLOW} { direction: ltr !important; text-align: start !important; }
[data-rast-dir] { unicode-bidi: isolate !important; }
/* An all-English cell or item inside Persian content: aligned right, read left to right. */
[data-rast-dir="rtl"] [data-rast-latin] { unicode-bidi: plaintext !important; text-align: right !important; }
[data-rast-dir="rtl"] :is(ul, ol), :is(ul, ol)[data-rast-dir="rtl"] { padding-left: 0 !important; padding-right: 1.9em !important; }
[data-rast-dir="rtl"]:is(blockquote), [data-rast-dir="rtl"] blockquote { border-left: 0 !important; border-right: 3px solid color-mix(in srgb, currentColor 25%, transparent) !important; padding-left: 0 !important; padding-right: 1em !important; margin-right: 0 !important; }
:is(${SEL.prose}, ${SEL.user}) :is(code, kbd, samp, .katex) { unicode-bidi: isolate; direction: ltr; }
${PRE}, ${PRE} code { direction: ltr !important; text-align: left !important; }
/* Handled on the wrapper, because the editor resets attributes set inside it. */
[data-rast-composer="rtl"] > ${SEL.composer}, [data-rast-composer="rtl"] > ${SEL.composer} ${FLOW} { direction: rtl !important; text-align: start !important; }
${SEL.article} textarea { unicode-bidi: plaintext; }
${digits}`;
}

function typography(s: Settings, siteFont: string): string {
  const stack = s.textFont ? `"${FACE.text}", ` : '';
  const family = `${stack}${siteFont || 'ui-sans-serif, system-ui, sans-serif'}`;
  return `
${TEXT} { font-size: ${s.fontSize}px !important; line-height: ${s.lineHeight} !important; ${s.textFont ? `font-family: ${family} !important;` : ''} }
${TEXT} :is(p, ul, ol, li, blockquote, table, th, td) { font-size: inherit !important; line-height: inherit !important; font-family: inherit !important; }
${TEXT} ${HEADINGS} { font-family: inherit !important; line-height: 1.5 !important; }
${SEL.prose} h1 { font-size: 1.45em !important; }
${SEL.prose} h2 { font-size: 1.28em !important; }
${SEL.prose} h3 { font-size: 1.14em !important; }
${SEL.prose} :is(h4, h5, h6) { font-size: 1em !important; }
${SEL.prose} { gap: ${s.blockGap}px !important; }
${SEL.prose} > * { margin-block: 0 !important; }
${SEL.prose} > ${HEADINGS}:not(:first-child) { margin-block-start: ${Math.round(s.blockGap * 0.7)}px !important; }
${SEL.prose} li + li { margin-block-start: ${Math.round(s.blockGap * 0.4)}px !important; }`;
}

function layout(s: Settings): string {
  const width = `${s.chatWidth}px`;
  const focus = s.focusMode
    ? `
${SEL.sidebar} { display: none !important; }
${SEL.header} { opacity: 0; transition: opacity .15s; }
${SEL.header}:is(:hover, :focus-within) { opacity: 1; }`
    : '';
  return `
${SEL.row}, ${SEL.row} > ${SEL.article} { max-width: ${width} !important; }
div:has(> form ${SEL.composer}) { padding-inline: max(16px, calc((100% - ${width}) / 2)) !important; }${focus}`;
}

const polish = `
${SEL.prose} > :is(p, ${HEADINGS.slice(4, -1)}) { padding-inline: 4px !important; }
${SEL.prose} li::marker { color: color-mix(in srgb, currentColor 60%, transparent); }
${SEL.prose} table { width: 100% !important; border-collapse: separate !important; border-spacing: 0 !important; border: 1px solid color-mix(in srgb, currentColor 14%, transparent) !important; border-radius: 10px; overflow: hidden; }
${SEL.prose} :is(th, td) { padding: .6em .9em !important; border: 0 !important; vertical-align: top; }
${SEL.prose} thead th { background: color-mix(in srgb, currentColor 6%, transparent); font-weight: 600 !important; }
${SEL.prose} tbody td { border-top: 1px solid color-mix(in srgb, currentColor 10%, transparent) !important; }
${SEL.prose} tbody tr:hover td { background: color-mix(in srgb, currentColor 3%, transparent); }
${SEL.prose} blockquote { background: color-mix(in srgb, currentColor 4%, transparent); border-radius: 6px; padding-block: .5em !important; }
${SEL.prose} :not(pre) > code { padding: .12em .38em !important; border-radius: 5px; font-size: .88em !important; overflow-wrap: anywhere; }
${CODE_BOX} { border-radius: 12px; }`;

function paint(scope: string, p: Palette): string {
  const tokens = TOKENS.map((t) => `${scope} ::highlight(${highlightName(t)}) { color: ${p[t]}; }`);
  return `
${scope} ${CODE_BOX} { background: ${p.bg} !important; color: ${p.fg} !important; border-color: color-mix(in srgb, ${p.fg} 18%, ${p.bg}) !important; }
${scope} ${CODE_BOX} > div { color: ${p.fg} !important; }
${scope} ${CODE_BOX} :is(button, div:has(> button)) { color: ${p.fg} !important; background-color: ${p.bg} !important; }
${scope} ${PRE} { background: transparent !important; }
${scope} ${PRE} :is(code, code *) { color: ${p.fg} !important; background: transparent !important; text-shadow: none !important; }
${tokens.join('\n')}`;
}

function code(s: Settings): string {
  const { light, dark } = CODE_THEMES[s.codeTheme];
  // The Persian face comes second: monospace fonts pull Persian letters apart.
  const names = [s.codeFont && `"${FACE.code}"`, s.textFont && `"${FACE.text}"`].filter(Boolean);
  // With the Latin option on, the text face has Latin letters too, so a
  // monospace family has to win before it.
  if (!s.codeFont) names.unshift('ui-monospace', 'Menlo');
  const family = [...names, 'ui-monospace', 'Menlo', 'Consolas', 'monospace'].join(', ');
  const wrap = s.codeWrap
    ? `${PRE}, ${PRE} code, ${PRE} code * { white-space: pre-wrap !important; overflow-wrap: anywhere !important; }`
    : '';
  const lines = s.lineNumbers
    ? `
${PRE}[data-rast-lines] { position: relative !important; padding-left: calc(var(--rast-gutter) + 2.2em) !important; }
${PRE}[data-rast-lines]::before { content: attr(data-rast-lines) / ""; position: absolute; left: .6em; width: calc(var(--rast-gutter) + .6em); white-space: pre; text-align: right; opacity: .45; pointer-events: none; user-select: none; }`
    : '';
  return `
${SEL.prose} :is(pre, code) { font-family: ${family} !important; font-variant-ligatures: ${s.ligatures ? 'normal' : 'none'} !important; }
${PRE}, ${PRE} code { font-size: ${s.codeSize}px !important; line-height: 1.7 !important; }
${wrap}${lines}
${light ? paint('html:not([data-mode="dark"])', light) : ''}
${dark ? paint('html[data-mode="dark"]', dark) : ''}`;
}

const TOGGLE = `
[data-rast-toggle] { all: unset; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; min-width: 32px; height: 28px; padding: 0 6px; border-radius: 6px; font: 600 11px/1 system-ui, sans-serif; opacity: .65; cursor: pointer; }
[data-rast-toggle]:hover { opacity: 1; background: color-mix(in srgb, currentColor 9%, transparent); }
[data-rast-toggle]:focus-visible { opacity: 1; outline: 2px solid currentColor; outline-offset: 1px; }`;

/** The complete stylesheet for claude.ai: a pure function of the settings. */
export function buildCss(s: Settings, siteFont = ''): string {
  if (!s.enabled) return '';
  return [
    typography(s, siteFont),
    s.direction === 'off' ? '' : direction(s) + TOGGLE,
    layout(s),
    s.polish ? polish : '',
    code(s),
  ].join('\n');
}
