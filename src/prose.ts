import { countWords, decide, MESSAGE_THRESHOLD, share, type Dir, type WordCount } from './direction';
import { toPersianDigits } from './digits';
import { proseText, ROOTS, SEL, SKIP, textNodes, unitsOf } from './dom';
import type { Settings } from './settings';

const CELLS = 'li, th, td';
const LABEL: Record<Dir | 'auto', string> = { auto: 'Auto', rtl: 'RTL', ltr: 'LTR' };

/** Sets direction, digits and the per-message button on the conversation. */
export class Prose {
  private originals = new Map<Text, { before: string; after: string }>();
  /** Keyed by chat and opening text, since rows are unmounted while scrolling. */
  private overrides = new Map<string, Dir>();

  constructor(private settings: () => Settings) {}

  update() {
    const s = this.settings();
    for (const node of this.originals.keys()) if (!node.isConnected) this.originals.delete(node);
    if (!s.enabled || s.direction === 'off') return this.reset();

    const messages = new Map<Element, Element[]>();
    for (const root of document.querySelectorAll(ROOTS)) {
      if (root.parentElement?.closest(ROOTS)) continue;
      const message = root.closest(`${SEL.assistant}, ${SEL.user}`) ?? root;
      messages.set(message, [...(messages.get(message) ?? []), root]);
    }
    for (const [message, roots] of messages) this.message(message, roots, s);
    this.composer(s);
  }

  private message(message: Element, roots: Element[], s: Settings) {
    const units = roots.flatMap(unitsOf).map((el) => ({ el, count: countWords(proseText(el)) }));
    const total = units.reduce<WordCount>(
      (sum, { count }) => ({ rtl: sum.rtl + count.rtl, ltr: sum.ltr + count.ltr }),
      { rtl: 0, ltr: 0 },
    );
    const forced = this.overrides.get(this.key(message));
    const persian = share(total) >= MESSAGE_THRESHOLD;
    for (const { el, count } of units) {
      const dir = forced ?? (s.direction === 'rtl' ? 'rtl' : decide(count, persian));
      this.mark(el, dir);
      if (dir === 'rtl' && s.persianDigits && count.rtl + total.rtl > 0) this.localize(el);
      else this.restore(el);
    }
    this.button(message, forced);
  }

  private mark(el: Element, dir: Dir | null) {
    if (dir) {
      if (el.getAttribute('data-rast-dir') !== dir) el.setAttribute('data-rast-dir', dir);
    } else el.removeAttribute('data-rast-dir');
    for (const cell of el.querySelectorAll(CELLS)) {
      const count = dir === 'rtl' ? countWords(cell.textContent ?? '') : null;
      cell.toggleAttribute('data-rast-latin', !!count && !count.rtl && count.ltr > 0);
    }
  }

  // Only the value of an existing text node changes, never the node itself, so
  // React's references stay valid and its next update simply overwrites ours.
  private localize(el: Element) {
    for (const node of textNodes(el, `${SKIP}, a`)) {
      if (this.originals.get(node)?.after === node.data) continue;
      const before = node.data;
      const after = toPersianDigits(before);
      if (after === before) {
        this.originals.delete(node);
        continue;
      }
      node.data = after;
      this.originals.set(node, { before, after });
    }
  }

  private restore(el?: Element) {
    for (const [node, { before, after }] of this.originals) {
      if (el && !el.contains(node)) continue;
      if (node.data === after) node.data = before;
      this.originals.delete(node);
    }
  }

  private key(message: Element): string {
    const role = message.matches(SEL.user) ? 'user' : 'assistant';
    // Digits are dropped because this class may rewrite them.
    const text = (message.matches(SEL.user) ? message : (message.querySelector(SEL.prose) ?? message)).textContent ?? '';
    const start = text.replace(/[\d\u06F0-\u06F9]/g, '').slice(0, 80);
    return `${location.pathname}|${role}|${start}`;
  }

  private button(message: Element, forced: Dir | undefined) {
    const bar = message.closest(SEL.article)?.querySelector(SEL.actions);
    if (!bar) return;
    let button = bar.querySelector<HTMLButtonElement>('[data-rast-toggle]');
    if (!button) {
      button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('data-rast-toggle', '');
      button.addEventListener('click', () => {
        const key = this.key(message);
        const next = ({ auto: 'rtl', rtl: 'ltr', ltr: undefined } as const)[this.overrides.get(key) ?? 'auto'];
        if (next) this.overrides.set(key, next);
        else this.overrides.delete(key);
        this.update();
      });
      // The bar ends with hidden items that take up space, so follow the last icon.
      const icon = [...bar.querySelectorAll(SEL.actionButton)].at(-1);
      if (icon) icon.after(button);
      else bar.append(button);
    }
    const label = LABEL[forced ?? 'auto'];
    if (button.textContent !== label) {
      button.textContent = label;
      button.title = `Text direction: ${label}. Click to change.`;
      button.setAttribute('aria-label', button.title);
    }
  }

  composer(s = this.settings()) {
    for (const editor of document.querySelectorAll<HTMLElement>(SEL.composer)) {
      const wrapper = editor.parentElement;
      if (!wrapper) continue;
      const active = s.enabled && s.direction !== 'off';
      const dir = active ? decide(countWords(proseText(editor)), false) : null;
      if (!dir) wrapper.removeAttribute('data-rast-composer');
      else if (wrapper.getAttribute('data-rast-composer') !== dir) wrapper.setAttribute('data-rast-composer', dir);
    }
  }

  private reset() {
    this.restore();
    for (const name of ['data-rast-dir', 'data-rast-latin', 'data-rast-composer'])
      for (const el of document.querySelectorAll(`[${name}]`)) el.removeAttribute(name);
    for (const el of document.querySelectorAll('[data-rast-toggle]')) el.remove();
  }
}
