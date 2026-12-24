/** Every claude.ai selector lives here: this is the file to fix when the site changes. */
export const SEL = {
  article: 'article',
  assistant: '[data-testid="assistant-message"]',
  user: '[data-testid="user-message"]',
  prose: '.standard-markdown',
  composer: '[data-testid="chat-input"]',
  actions: '[data-testid="message-actions"], [data-testid="user-message-actions"]',
  actionButton: '[data-testid^="action-bar-"]',
  sidebar: 'aside:has(> [data-testid="sidebar"])',
  header: '[data-testid="chat-header"]',
  row: '[data-testid="transcript-row"]',
} as const;

export const ROOTS = `${SEL.prose}, ${SEL.user}`;
const UNITS = 'p, h1, h2, h3, h4, h5, h6, ul, ol, blockquote, table';
/** Content that is never judged or rewritten as prose. */
export const SKIP = 'pre, code, kbd, samp, svg, button, .katex, math, [data-rast-toggle]';

/** Outermost text blocks of a message: a list or a table is judged as a whole. */
export function unitsOf(root: Element): Element[] {
  const units = [...root.querySelectorAll(UNITS)].filter((el) => {
    if (el.closest('pre')) return false;
    const outer = el.parentElement?.closest(UNITS);
    return !outer || !root.contains(outer);
  });
  return units.length ? units : [root];
}

export function textNodes(root: Node, skip: string): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (n) => {
    if (n.nodeType === Node.TEXT_NODE) return NodeFilter.FILTER_ACCEPT;
    return skip && (n as Element).matches(skip) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
  });
  const out: Text[] = [];
  while (walker.nextNode()) out.push(walker.currentNode as Text);
  return out;
}

export const proseText = (root: Element) => textNodes(root, SKIP).map((t) => t.data).join(' ');
