import { fetchFont } from '../src/font-fetch';
import type { FontReply, RuntimeMessage } from '../src/messages';
import { updateSettings } from '../src/storage';

export default defineBackground(() => {
  browser.runtime.onMessage.addListener((message: RuntimeMessage, sender, reply: (r: FontReply) => void) => {
    if (sender.id !== browser.runtime.id || message?.type !== 'font:load') return;
    fetchFont(message.family).then(
      (files) => reply({ ok: true, files }),
      (error: unknown) => reply({ ok: false, error: error instanceof Error ? error.message : 'Font failed to load.' }),
    );
    return true; // the reply is asynchronous
  });

  browser.commands.onCommand.addListener((command) => {
    if (command === 'toggle-focus') void updateSettings((s) => ({ focusMode: !s.focusMode }));
    if (command === 'toggle-enabled') void updateSettings((s) => ({ enabled: !s.enabled }));
  });
});
