export type Dir = 'rtl' | 'ltr';
export interface WordCount {
  rtl: number;
  ltr: number;
}

// Words, not letters: "Action: اسکریپت یا API call" is mostly Latin letters,
// yet it is a Persian line. Digits and punctuation carry no direction.
const RTL_WORD =
  /[\u05D0-\u05EA\u0620-\u064A\u066E-\u06D3\u06FA-\u06FF\u0750-\u077F\uFB50-\uFDFB\uFE70-\uFEFC][\u05D0-\u05EA\u0610-\u061A\u0620-\u065F\u066E-\u06D3\u06FA-\u06FF\u0750-\u077F\uFB50-\uFDFB\uFE70-\uFEFC\u200C]*/g;
const LTR_WORD = /\p{Script=Latin}[\p{Script=Latin}\p{N}_'\u2019./@:-]*/gu;

export function countWords(text: string): WordCount {
  return {
    rtl: text.match(RTL_WORD)?.length ?? 0,
    ltr: text.match(LTR_WORD)?.length ?? 0,
  };
}

export const share = ({ rtl, ltr }: WordCount): number => (rtl ? rtl / (rtl + ltr) : 0);

/** RTL share from which a whole message counts as Persian. */
export const MESSAGE_THRESHOLD = 0.3;
const BLOCK_THRESHOLD = 0.3;
/** In a Persian message, a short line full of English terms is still Persian. */
const BLOCK_THRESHOLD_IN_RTL = 0.15;

/** Direction of one block, or null when it has no letters to judge by. */
export function decide(count: WordCount, messageIsRtl: boolean): Dir | null {
  if (!count.rtl && !count.ltr) return messageIsRtl ? 'rtl' : null;
  const limit = messageIsRtl ? BLOCK_THRESHOLD_IN_RTL : BLOCK_THRESHOLD;
  return share(count) >= limit ? 'rtl' : 'ltr';
}
