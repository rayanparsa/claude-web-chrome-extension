import { highlightName } from './css';
import { SEL, textNodes } from './dom';
import { TOKENS, type Token } from './themes';
import { tokenize } from './tokenize';

interface Painted {
  text: string;
  nodes: Text[];
  ranges: { token: Token; range: Range }[];
}

/**
 * Colors code with the CSS Custom Highlight API. Nothing is added to the page's
 * DOM, so React keeps full ownership of its nodes and copying is unaffected.
 */
export class CodeBlocks {
  private painted = new Map<HTMLElement, Painted>();
  private highlights = new Map<Token, Highlight>();
  private resize = new ResizeObserver((entries) => {
    if (this.numbers) for (const e of entries) this.number(e.target as HTMLElement);
  });
  private paint = false;
  private numbers = false;

  configure(paint: boolean, numbers: boolean) {
    if (paint && !this.paint) {
      for (const token of TOKENS) {
        const h = new Highlight();
        this.highlights.set(token, h);
        CSS.highlights.set(highlightName(token), h);
      }
    }
    this.paint = paint;
    this.numbers = numbers;
    if (!paint) {
      for (const token of TOKENS) CSS.highlights.delete(highlightName(token));
      this.highlights.clear();
      this.painted.clear();
    }
  }

  update() {
    for (const [pre, entry] of this.painted) if (!pre.isConnected) this.forget(pre, entry);
    for (const pre of document.querySelectorAll<HTMLElement>(`${SEL.prose} pre`)) {
      if (this.paint) this.color(pre);
      if (this.numbers) {
        this.resize.observe(pre);
        this.number(pre);
      } else {
        this.resize.unobserve(pre);
        pre.removeAttribute('data-rast-lines');
        pre.style.removeProperty('--rast-gutter');
      }
    }
  }

  private forget(pre: HTMLElement, entry: Painted) {
    for (const { token, range } of entry.ranges) this.highlights.get(token)?.delete(range);
    this.painted.delete(pre);
  }

  private color(pre: HTMLElement) {
    const code = pre.querySelector('code');
    if (!code) return;
    const nodes = textNodes(code, '');
    const text = nodes.map((n) => n.data).join('');
    const old = this.painted.get(pre);
    // Same text in new nodes still needs new ranges, so compare both.
    if (old?.text === text && old.nodes.length === nodes.length && old.nodes.every((n, i) => n === nodes[i])) return;
    if (old) this.forget(pre, old);

    const language = /(?:^|\s)language-(\S+)/.exec(code.className)?.[1]?.toLowerCase() ?? '';
    const ranges: Painted['ranges'] = [];
    let index = 0;
    let base = 0;
    for (const { start, end, token } of tokenize(text, language)) {
      while (index < nodes.length && base + nodes[index]!.length <= start) base += nodes[index++]!.length;
      // One token may span several text nodes.
      for (let i = index, b = base; i < nodes.length && b < end; b += nodes[i++]!.length) {
        const node = nodes[i]!;
        const range = document.createRange();
        range.setStart(node, Math.max(0, start - b));
        range.setEnd(node, Math.min(node.length, end - b));
        this.highlights.get(token)?.add(range);
        ranges.push({ token, range });
      }
    }
    this.painted.set(pre, { text, nodes, ranges });
  }

  /** Numbers live in an attribute shown by ::before; wrapped rows get blank lines. */
  private number(pre: HTMLElement) {
    const code = pre.querySelector('code');
    if (!code) return;
    const nodes = textNodes(code, '');
    const lines = nodes.map((n) => n.data).join('').replace(/\n$/, '').split('\n');
    if (lines.length < 2) {
      pre.removeAttribute('data-rast-lines');
      return;
    }
    const rowHeight = parseFloat(getComputedStyle(pre).lineHeight) || 1;
    const wraps = getComputedStyle(code).whiteSpace !== 'pre';
    let index = 0;
    let base = 0;
    let start = 0;
    const locate = (offset: number): [Text, number] => {
      while (index < nodes.length - 1 && base + nodes[index]!.length < offset) base += nodes[index++]!.length;
      return [nodes[index]!, Math.min(nodes[index]!.length, offset - base)];
    };
    const label = lines.map((line, i) => {
      let rows = 1;
      if (wraps && line) {
        const range = document.createRange();
        range.setStart(...locate(start + 1));
        range.setEnd(...locate(start + line.length));
        rows = Math.max(1, Math.round((range.getBoundingClientRect().height || rowHeight) / rowHeight));
      }
      start += line.length + 1;
      return `${i + 1}${'\n'.repeat(rows - 1)}`;
    });
    const value = label.join('\n');
    if (pre.dataset.rastLines !== value) pre.dataset.rastLines = value;
    const gutter = `${String(lines.length).length}ch`;
    if (pre.style.getPropertyValue('--rast-gutter') !== gutter) pre.style.setProperty('--rast-gutter', gutter);
  }
}
