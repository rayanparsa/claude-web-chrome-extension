import type { FontFile, FontRole } from './fonts';
import type { FontReply, RuntimeMessage } from './messages';

/** Private family names, so claude.ai's own fonts are never shadowed. */
export const FACE: Record<FontRole, string> = { text: 'Rast Text', code: 'Rast Code' };

const active: Record<FontRole, { key: string; faces: FontFace[] }> = {
  text: { key: '', faces: [] },
  code: { key: '', faces: [] },
};

const decode = (data: string) => Uint8Array.from(atob(data), (c) => c.charCodeAt(0));

/**
 * Registers a font in this document. Persian text needs only the Arabic subset:
 * Latin letters then fall through to the next family in the stack.
 */
export async function applyFont(role: FontRole, family: string, latin: boolean): Promise<void> {
  const slot = active[role];
  const key = `${family}|${latin}`;
  if (slot.key === key) return;
  slot.key = key;

  let files: FontFile[] = [];
  if (family) {
    const message: RuntimeMessage = { type: 'font:load', family, role };
    const reply = (await browser.runtime.sendMessage(message)) as FontReply;
    if (slot.key !== key) return; // a newer choice won
    if (!reply.ok) {
      slot.key = '';
      throw new Error(reply.error);
    }
    files = reply.files.filter((f) => (f.subset === 'arabic' ? role === 'text' : latin));
  }
  const faces = files.map(
    (f) =>
      new FontFace(FACE[role], decode(f.data), {
        weight: f.weight,
        unicodeRange: f.unicodeRange,
        display: 'swap',
      }),
  );
  slot.faces.forEach((f) => document.fonts.delete(f));
  faces.forEach((f) => document.fonts.add(f));
  slot.faces = faces;
}
