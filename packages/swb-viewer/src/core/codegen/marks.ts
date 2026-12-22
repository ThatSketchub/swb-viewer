/**
 * Marks remember which part of a generated text came from which block, view or script.
 *
 * Generated code goes through many hands before it is finished: values are put into statements,
 * statements into methods, and in the end everything is indented. Positions would change at every
 * step. So a mark travels inside the text itself, as characters that Unicode sets aside for a
 * program's own use. `finish` takes them out again and reports where they were.
 */
import type { CodeSpan, GeneratedText } from "./types";

const OPEN = "\uFDD0";
const CLOSE = "\uFDD1";
const FIRST_DIGIT = 0xfde0;
const BASE = 16;

/** Every character that a mark can contain. */
const MARK_CHARACTERS = /[\uFDD0\uFDD1\uFDE0-\uFDEF]+/g;

const UNNEEDED_CARRIAGE_RETURN = /\r(?=[\uFDD0\uFDD1\uFDE0-\uFDEF]*(?:\n|$))/g;

type SpanOwner =
  | { kind: "block"; script: string; id: string }
  | { kind: "script"; id: string }
  | { kind: "view"; id: string };

/** The marks of one generated text. */
export interface CodeMarks {
  /** Marks the code of a block. An empty text stays empty. */
  block(script: string, id: string, code: string): string;
  /** Marks the code of a whole script. */
  script(key: string, code: string): string;
  /** Marks the XML of a view. */
  view(id: string, code: string): string;
  /** Takes the marks out of the finished text. */
  finish(code: string): GeneratedText;
}

/** Starts a new text. Marks of different texts do not fit together. */
export function createCodeMarks(): CodeMarks {
  const owners: SpanOwner[] = [];

  const wrap = (owner: SpanOwner, code: string) => {
    if (code === "") return "";
    owners.push(owner);
    return `${OPEN}${encode(owners.length - 1)}${code}${CLOSE}`;
  };

  return {
    block: (script, id, code) => wrap({ kind: "block", script, id }, code),
    script: (id, code) => wrap({ kind: "script", id }, code),
    view: (id, code) => wrap({ kind: "view", id }, code),
    finish: (code) => finish(code, owners),
  };
}

/** The same text without marks, for code that has to look at what a value says. */
export function withoutMarks(code: string): string {
  return code.replace(MARK_CHARACTERS, "");
}

/**
 * Ends every line with `\n` only. A carriage return and a line feed are one end, also with a mark
 * between them. A carriage return on its own ends a line too, as it does in Java and XML. One at the
 * end is left out, because generated code gets its own line break behind every part.
 */
export function withLineFeeds(code: string): string {
  return code.replace(UNNEEDED_CARRIAGE_RETURN, "").replaceAll("\r", "\n");
}

/** Whether a character belongs to a mark. Such a character takes up no room in the finished text. */
export function isMarkCharacter(character: string): boolean {
  const code = character.charCodeAt(0);
  return code === 0xfdd0 || code === 0xfdd1 || (code >= FIRST_DIGIT && code < FIRST_DIGIT + BASE);
}

function encode(index: number): string {
  return Array.from(index.toString(BASE), (digit) =>
    String.fromCharCode(FIRST_DIGIT + Number.parseInt(digit, BASE)),
  ).join("");
}

function finish(code: string, owners: readonly SpanOwner[]): GeneratedText {
  const spans: CodeSpan[] = [];
  /** The marks that are open, as positions in `spans`. -1 stands for one that makes no sense. */
  const open: number[] = [];
  let text = "";
  let at = 0;

  while (at < code.length) {
    const next = nextMark(code, at);
    text += code.slice(at, next);
    at = next;
    if (at >= code.length) break;

    if (code[at] === OPEN) {
      at++;
      let index = 0;
      let digits = 0;
      while (at < code.length && isDigit(code.charCodeAt(at))) {
        index = index * BASE + code.charCodeAt(at) - FIRST_DIGIT;
        digits++;
        at++;
      }
      const owner = digits > 0 ? owners[index] : undefined;
      if (owner) {
        open.push(spans.length);
        spans.push({ ...owner, start: text.length, end: text.length });
      } else {
        open.push(-1);
      }
    } else {
      if (code[at] === CLOSE) {
        const span = spans[open.pop() ?? -1];
        if (span) span.end = text.length;
      }
      at++;
    }
  }

  // A mark without its end covers the rest of the text.
  for (const index of open) {
    const span = spans[index];
    if (span) span.end = text.length;
  }
  return { text, spans: spans.filter((span) => span.end > span.start) };
}

function isDigit(code: number): boolean {
  return code >= FIRST_DIGIT && code < FIRST_DIGIT + BASE;
}

function nextMark(code: string, from: number): number {
  for (let at = from; at < code.length; at++) {
    const unit = code.charCodeAt(at);
    if (unit >= 0xfdd0 && unit <= 0xfdef && isMarkCharacter(code[at]!)) return at;
  }
  return code.length;
}
