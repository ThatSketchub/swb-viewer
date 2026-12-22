/** Changes a generated text and keeps its spans in the right places. */
import type { GeneratedText } from "./types";

/** Puts `text` in the place of everything from `start` up to `end`. */
export interface TextEdit {
  start: number;
  end: number;
  text: string;
}

/** Applies edits that are in the order of the text and do not overlap. */
export function applyEdits(
  { text, spans }: GeneratedText,
  edits: readonly TextEdit[],
): GeneratedText {
  const parts: string[] = [];
  /** How far everything behind an edit moves. */
  const shifts: number[] = [];
  let at = 0;
  let shift = 0;
  for (const edit of edits) {
    parts.push(text.slice(at, edit.start), edit.text);
    at = edit.end;
    shift += edit.text.length - (edit.end - edit.start);
    shifts.push(shift);
  }
  parts.push(text.slice(at));

  const moved = (position: number, isEnd: boolean) => {
    const passed = countPassed(edits, position);
    const target = position + (shifts[passed - 1] ?? 0);
    const next = edits[passed];
    if (!next || next.start >= position) return target;
    // The position is inside a part that was replaced. The span then covers the new text.
    return target - (position - next.start) + (isEnd ? next.text.length : 0);
  };
  return {
    text: parts.join(""),
    spans: spans
      .map((span) => ({ ...span, start: moved(span.start, false), end: moved(span.end, true) }))
      .filter(({ start, end }) => start < end),
  };
}

/** How many edits end at or before a position. */
function countPassed(edits: readonly TextEdit[], position: number): number {
  let low = 0;
  let high = edits.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (edits[middle]!.end <= position) low = middle + 1;
    else high = middle;
  }
  return low;
}
