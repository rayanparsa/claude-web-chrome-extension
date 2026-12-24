import type { FontFile, FontRole } from './fonts';

export type RuntimeMessage = { type: 'font:load'; family: string; role: FontRole };
export type FontReply = { ok: true; files: FontFile[] } | { ok: false; error: string };
export type TabMessage = { type: 'instructions:insert' };
export type TabReply = { ok: boolean };
