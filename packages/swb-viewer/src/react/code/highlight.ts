/** Finds the words that a code view shows in color. */
import type { CodeLanguage } from "../../core/codegen/types";

export type TokenKind =
  | "keyword"
  | "type"
  | "function"
  | "string"
  | "number"
  | "comment"
  | "annotation"
  | "tag"
  | "attribute";

export interface CodeToken {
  start: number;
  end: number;
  kind: TokenKind;
}

const JAVA_KEYWORDS = new Set(
  (
    "abstract assert boolean break byte case catch char class const continue default do double " +
    "else enum extends false final finally float for goto if implements import instanceof int " +
    "interface long native new null package private protected public return short static strictfp " +
    "super switch synchronized this throw throws transient true try var void volatile while " +
    "fun val when object companion override open internal lateinit by in is as"
  ).split(" "),
);

const COMMENT = String.raw`\/\/[^\n]*|\/\*(?:[^*]|\*(?!\/))*(?:\*\/)?`;
const STRING = String.raw`"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?`;

const JAVA = new RegExp(`${COMMENT}|${STRING}|@\\w+|\\d[\\w.]*|[A-Za-z_$][\\w$]*`, "g");
const JSON_TEXT = /"(?:\\.|[^"\\\n])*"?|-?\d[\w.+-]*|[a-z]+/g;
const XML = /<!--(?:[^-]|-(?!->))*(?:-->)?|"[^"]*"?|'[^']*'?|<[/?!]?[\w:.-]*|[/?]?>|[\w:.-]+/g;

/** Files over this size are shown without colors. */
const MAX_LENGTH = 2_000_000;

export function highlight(code: string, language: CodeLanguage): CodeToken[] {
  if (code.length > MAX_LENGTH) return [];
  switch (language) {
    case "java":
    case "kotlin":
    case "gradle":
      return findTokens(code, JAVA, javaKind);
    case "xml":
      return findTokens(code, XML, xmlKind);
    case "json":
      return findTokens(code, JSON_TEXT, jsonKind);
    case "text":
      return [];
  }
}

type KindOf = (word: string, code: string, end: number) => TokenKind | null;

function findTokens(code: string, pattern: RegExp, kindOf: KindOf): CodeToken[] {
  const tokens: CodeToken[] = [];
  try {
    for (const match of code.matchAll(pattern)) {
      const word = match[0];
      const end = match.index + word.length;
      const kind = kindOf(word, code, end);
      if (kind) tokens.push({ start: match.index, end, kind });
    }
  } catch {
    // A browser gives up on a comment or text of several megabytes. The rest stays without colors.
  }
  return tokens;
}

const javaKind: KindOf = (word, code, end) => {
  const first = word[0]!;
  if (first === "/") return "comment";
  if (first === '"' || first === "'") return "string";
  if (first === "@") return "annotation";
  if (first >= "0" && first <= "9") return "number";
  if (JAVA_KEYWORDS.has(word)) return "keyword";
  if (code[end] === "(") return first >= "A" && first <= "Z" ? "type" : "function";
  return first >= "A" && first <= "Z" ? "type" : null;
};

const xmlKind: KindOf = (word, code, end) => {
  if (word.startsWith("<!--")) return "comment";
  const first = word[0]!;
  if (first === '"' || first === "'") return "string";
  if (first === "<" || word.endsWith(">")) return "tag";
  return code[end] === "=" ? "attribute" : null;
};

const jsonKind: KindOf = (word, code, end) => {
  if (word[0] === '"') return code[end] === ":" ? "attribute" : "string";
  return /^[a-z]/.test(word) ? "keyword" : "number";
};
