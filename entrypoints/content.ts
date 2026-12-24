import { CodeBlocks } from '../src/code-blocks';
import { composer, insertText, isEmpty, isNewChat } from '../src/composer';
import { buildCss } from '../src/css';
import { SEL } from '../src/dom';
import { applyFont } from '../src/font-faces';
import type { TabMessage, TabReply } from '../src/messages';
import { Prose } from '../src/prose';
import type { Settings } from '../src/settings';
import { loadSettings, watchSettings } from '../src/storage';

const FLUSH_MS = 80;

export default defineContentScript({
  matches: ['https://claude.ai/*'],
  runAt: 'document_start',
  async main(ctx) {
    let settings: Settings = await loadSettings();
    const sheet = new CSSStyleSheet();
    const prose = new Prose(() => settings);
    const blocks = new CodeBlocks();
    let handledPath = '';
    let siteFont = '';

    const warn = (error: unknown) => console.warn('[Rast]', error instanceof Error ? error.message : error);

    function autoInsert() {
      if (location.pathname === handledPath) return;
      if (!isNewChat(location.pathname)) {
        handledPath = location.pathname;
        return;
      }
      if (!composer()) return; // still loading, the next flush tries again
      handledPath = location.pathname;
      if (!settings.enabled || !settings.autoInsert || !settings.instructions.trim()) return;
      // Give the site time to restore a saved draft, which must not be touched.
      ctx.setTimeout(() => {
        const box = composer();
        if (box && isEmpty(box) && isNewChat(location.pathname)) insertText(settings.instructions);
      }, 600);
    }

    let pending = false;
    const flush = () => {
      pending = false;
      if (ctx.isInvalid) return;
      if (!siteFont) {
        // Claude's own font, read from an ancestor this extension never styles.
        const host = document.querySelector(SEL.prose)?.parentElement ?? composer()?.closest('form');
        if (host) {
          siteFont = getComputedStyle(host).fontFamily;
          render();
        }
      }
      prose.update();
      blocks.update();
      autoInsert();
    };
    const schedule = () => {
      if (pending) return;
      pending = true;
      ctx.setTimeout(flush, FLUSH_MS);
    };

    function render() {
      sheet.replaceSync(buildCss(settings, siteFont));
      if (!document.adoptedStyleSheets.includes(sheet)) document.adoptedStyleSheets.push(sheet);
    }

    function apply() {
      render();
      const on = settings.enabled;
      blocks.configure(on && settings.codeTheme !== 'claude', on && settings.lineNumbers);
      applyFont('text', on ? settings.textFont : '', settings.fontForLatin).then(schedule, warn);
      applyFont('code', on ? settings.codeFont : '', true).then(schedule, warn);
      schedule();
    }

    apply();
    const observer = new MutationObserver(schedule);
    observer.observe(document, { childList: true, subtree: true, characterData: true });
    watchSettings((next) => {
      settings = next;
      apply();
    });

    const onMessage = (message: TabMessage, _: unknown, reply: (r: TabReply) => void) => {
      if (message?.type === 'instructions:insert') reply({ ok: insertText(settings.instructions) });
    };
    browser.runtime.onMessage.addListener(onMessage);

    // The extension was reloaded or updated: this copy must leave the page clean.
    // No extension API may be called here, they all throw by now. Chrome has
    // already dropped the storage and message listeners.
    ctx.onInvalidated(() => {
      observer.disconnect();
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet);
      settings = { ...settings, enabled: false };
      prose.update();
      blocks.configure(false, false);
      blocks.update();
    });
  },
});
