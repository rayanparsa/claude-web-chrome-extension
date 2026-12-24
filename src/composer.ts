import { SEL } from './dom';

export const composer = () => document.querySelector<HTMLElement>(SEL.composer);
export const isEmpty = (el: HTMLElement) => !el.textContent?.trim();
export const isNewChat = (path: string) => /^\/(?:new\/?)?$/.test(path);

/** Types text at the end of the input box. Never sends it. */
export function insertText(text: string): boolean {
  const el = composer();
  if (!el) return false;
  el.focus();
  const selection = getSelection();
  selection?.selectAllChildren(el);
  selection?.collapseToEnd();
  // The editor listens for real input, which execCommand still produces.
  return document.execCommand('insertText', false, `${text}\n\n`);
}
