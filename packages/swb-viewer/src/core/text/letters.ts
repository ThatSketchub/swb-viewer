/** Splits a text into what a reader sees as one letter. */

const segmenter =
  "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

/** Signs that belong to the letter before them, such as an accent, stay with it. */
export function splitLetters(text: string): string[] {
  const isPlain = /^[\x20-\x7e]*$/.test(text);
  if (isPlain || !segmenter) return Array.from(text);
  return Array.from(segmenter.segment(text), ({ segment }) => segment);
}
