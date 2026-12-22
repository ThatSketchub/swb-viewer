/**
 * Letters that turn the reading direction of the text behind them. They have no picture of their own,
 * and with them a line of code can look like something that it does not do.
 */
const DIRECTION_LETTERS = /[\u202a-\u202e\u2066-\u2069]/g;

/** Puts a visible mark such as `[U+202E]` in the place of every letter that turns the direction. */
export function markDirectionLetters(text: string): string {
  return text.replace(
    DIRECTION_LETTERS,
    (letter) => `[U+${letter.charCodeAt(0).toString(16).toUpperCase()}]`,
  );
}

const RIGHT_TO_LEFT_LETTER =
  /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]/u;

/** Whether a paragraph runs from right to left. Its first letter decides, as on Android. */
export function isRightToLeft(paragraph: string): boolean {
  const firstLetter = /\p{L}/u.exec(paragraph)?.[0];
  return firstLetter !== undefined && RIGHT_TO_LEFT_LETTER.test(firstLetter);
}
