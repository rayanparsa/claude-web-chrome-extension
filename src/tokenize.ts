import type { Root, RootContent } from 'hast';
import type { LanguageFn } from 'highlight.js';
import dockerfile from 'highlight.js/lib/languages/dockerfile';
import http from 'highlight.js/lib/languages/http';
import nginx from 'highlight.js/lib/languages/nginx';
import powershell from 'highlight.js/lib/languages/powershell';
import properties from 'highlight.js/lib/languages/properties';
import dart from 'highlight.js/lib/languages/dart';
import { common, createLowlight } from 'lowlight';
import type { Token } from './themes';

export interface Segment {
  start: number;
  end: number;
  token: Token;
}

const hcl: LanguageFn = (hljs) => ({
  name: 'HCL',
  aliases: ['terraform', 'tf', 'tfvars'],
  keywords: {
    keyword: 'resource data variable output module provider terraform locals for in if dynamic moved import',
    literal: 'true false null',
  },
  contains: [
    hljs.HASH_COMMENT_MODE,
    hljs.C_LINE_COMMENT_MODE,
    hljs.C_BLOCK_COMMENT_MODE,
    hljs.QUOTE_STRING_MODE,
    hljs.NUMBER_MODE,
    { className: 'attr', begin: /[\w-]+(?=\s*=(?!=))/ },
    { className: 'title', begin: /\b\w+(?=\()/ },
  ],
});

const promql: LanguageFn = (hljs) => ({
  name: 'PromQL',
  keywords: {
    keyword: 'by without on ignoring group_left group_right bool offset and or unless',
  },
  contains: [
    hljs.HASH_COMMENT_MODE,
    hljs.QUOTE_STRING_MODE,
    hljs.APOS_STRING_MODE,
    { className: 'title', begin: /\b(?!by\b|without\b|on\b|ignoring\b|and\b|or\b|unless\b)[a-z_]\w*(?=\s*\()/ },
    { className: 'attr', begin: /\b\w+(?=\s*(?:=~|!~|!=|=)\s*")/ },
    { className: 'number', begin: /\b\d+(?:\.\d+)?(?:ms|[smhdwy])?\b/ },
  ],
});

const lowlight = createLowlight({
  ...common, dockerfile, http, nginx, powershell, properties, dart, hcl, promql,
});

const GROUPS: Record<string, Token> = {
  'hljs-comment': 'comment', 'hljs-quote': 'comment', 'hljs-doctag': 'comment',
  'hljs-keyword': 'keyword', 'hljs-selector-tag': 'keyword', 'hljs-name': 'keyword',
  'hljs-string': 'string', 'hljs-regexp': 'string', 'hljs-char': 'string',
  'hljs-number': 'number', 'hljs-literal': 'number', 'hljs-symbol': 'number',
  'hljs-title': 'function', 'hljs-section': 'function',
  'hljs-built_in': 'type', 'hljs-type': 'type', 'hljs-class': 'type', 'hljs-selector-class': 'type',
  'hljs-attr': 'variable', 'hljs-attribute': 'variable', 'hljs-property': 'variable',
  'hljs-variable': 'variable', 'hljs-template-variable': 'variable', 'hljs-selector-id': 'variable',
  'hljs-meta': 'meta', 'hljs-bullet': 'meta', 'hljs-link': 'meta',
  'hljs-addition': 'added', 'hljs-deletion': 'removed',
};

const SHELL = new Set(['bash', 'sh', 'zsh', 'shell', 'console']);
// A word at the start of a command (not of a continued line), or a flag.
const SHELL_PARTS =
  /(?<=(?<!\\\n[ \t]*)(?:^|[|;&(]|\b(?:then|do|else|sudo|xargs))[ \t]*)(?<command>[A-Za-z_][\w./-]*)(?![\w./-]*=)|(?<=\s)(?<flag>--?[A-Za-z][\w-]*)/gm;

/** highlight.js leaves most commands and all flags plain, so fill those gaps. */
function shellParts(code: string, taken: Segment[]): Segment[] {
  const extra: Segment[] = [];
  for (const m of code.matchAll(SHELL_PARTS)) {
    const start = m.index;
    const end = start + m[0].length;
    if (taken.some((t) => t.start < end && start < t.end)) continue;
    extra.push({ start, end, token: m.groups?.command ? 'function' : 'variable' });
  }
  return [...taken, ...extra].sort((a, b) => a.start - b.start);
}

const MAX_LENGTH = 60_000;

/** Token positions as offsets into `code`; empty for unknown languages. */
export function tokenize(code: string, language: string): Segment[] {
  if (!lowlight.registered(language) || code.length > MAX_LENGTH) return [];
  const out: Segment[] = [];
  let offset = 0;
  const visit = (node: Root | RootContent, inherited?: Token) => {
    if (node.type === 'text') {
      const start = offset;
      offset += node.value.length;
      if (inherited && node.value.trim()) out.push({ start, end: offset, token: inherited });
      return;
    }
    if (node.type !== 'root' && node.type !== 'element') return;
    const names = node.type === 'element' ? node.properties.className : undefined;
    const own = Array.isArray(names) ? names.map((n) => GROUPS[String(n)]).find(Boolean) : undefined;
    // Interpolation such as ${x} inside a string goes back to plain text.
    const reset = Array.isArray(names) && names.includes('hljs-subst');
    for (const child of node.children) visit(child, own ?? (reset ? undefined : inherited));
  };
  visit(lowlight.highlight(language, code));
  return SHELL.has(language) ? shellParts(code, out) : out;
}
