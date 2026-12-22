/** Java's `String.format`, as far as it can work with texts. */
import { isMarkCharacter, withoutMarks } from "../marks";

/** The finished text, or why there is none. */
export type FormatResult =
  { isComplete: true; text: string } | { isComplete: false; problem: FormatProblem };

/** Why a template cannot be filled in. */
export type FormatProblem =
  /** It asks for more values than there are. */
  | { kind: "missingValue"; needed: number }
  /** It has something like `%d` or a `%` on its own, which Java refuses for a text. */
  | { kind: "unknownPlace"; place: string }
  /** The text would get too long, because a template can ask for the same value many times. */
  | { kind: "tooLong" };

const LONGEST_TEXT = 10_000_000;

/**
 * A place for a value: `%s`, `%2$s` for the second value, `%-10s` with a width or `%.3s` with a
 * length. `%%` and `%n` have the same form. The last alternative finds a `%` that starts none.
 */
const PLACE = /%(?:(\d{1,9})\$)?([-#+ 0,(<]*)(\d{1,3})?(?:\.(\d{1,9}))?([a-zA-Z%])|%/g;

/** Puts values into a template such as `%1$s.setText(%2$s);`. */
export function formatTemplate(template: string, values: readonly string[]): FormatResult {
  let text = "";
  let copiedUntil = 0;
  let needed = 0;
  /** Places without a number take the values in their order. */
  let unnumbered = 0;

  for (const match of template.matchAll(PLACE)) {
    const [place, number, flags = "", width = "0", length, letter = "none"] = match;
    text += template.slice(copiedUntil, match.index);
    copiedUntil = match.index + place.length;
    if (text.length > LONGEST_TEXT) return problem({ kind: "tooLong" });

    const isAlignedLeft = flags === "-" && width !== "0";
    const position = number === undefined ? unnumbered + 1 : Number(number);
    if (place === "%n") {
      text += "\n";
    } else if ((flags !== "" && !isAlignedLeft) || !"sSbB%".includes(letter) || position === 0) {
      return problem({ kind: "unknownPlace", place });
    } else if (letter === "%") {
      text += pad("%", Number(width), isAlignedLeft);
    } else {
      if (number === undefined) unnumbered++;
      needed = Math.max(needed, position);
      const value = convert(values[position - 1] ?? "", letter, length);
      text += pad(value, Number(width), isAlignedLeft);
    }
  }
  text += template.slice(copiedUntil);

  if (needed > values.length) return problem({ kind: "missingValue", needed });
  if (text.length > LONGEST_TEXT) return problem({ kind: "tooLong" });
  return { isComplete: true, text };
}

function problem(what: FormatProblem): FormatResult {
  return { isComplete: false, problem: what };
}

/** What `%s`, `%S` or `%b` makes of a value. */
function convert(value: string, letter: string, length: string | undefined): string {
  // For Java, every text counts as true.
  const text = letter === "b" || letter === "B" ? "true" : value;
  const cut = length === undefined ? text : firstCharacters(text, Number(length));
  return letter === "S" || letter === "B" ? cut.toUpperCase() : cut;
}

function firstCharacters(text: string, count: number): string {
  let kept = "";
  for (const character of text) {
    if (kept.length >= count) break;
    if (!isMarkCharacter(character)) kept += character;
  }
  return kept;
}

function pad(text: string, width: number, isAlignedLeft: boolean): string {
  if (width === 0) return text;
  const fullLength = width + text.length - withoutMarks(text).length;
  return isAlignedLeft ? text.padEnd(fullLength) : text.padStart(fullLength);
}
