/** The last steps for all Java code, of a whole file as well as of a single script. */
import { MAX_LENGTH } from "../limits";
import type { CodeMarks } from "../marks";
import type { GeneratedText } from "../types";
import { fitCallsToClass, type ClassOfCode } from "./activity/context-calls";
import { formatJava } from "./format";

/** The scripts and adapters stay below `MAX_LENGTH`. The rest is a small part of a real file. */
const LONGEST_CODE = 2 * MAX_LENGTH;

/**
 * Indents the code, fits it to its class and takes the marks out. The result is `null` when the code
 * is too long, or gets too long on the way.
 */
export function finishJava(
  code: string,
  marks: CodeMarks,
  target: ClassOfCode,
): GeneratedText | null {
  const formatted = formatJava(code, LONGEST_CODE);
  return formatted === null ? null : fitCallsToClass(marks.finish(formatted), target, LONGEST_CODE);
}
