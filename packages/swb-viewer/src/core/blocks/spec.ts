/** One part of a block's text: a word, or a place for a value. */
export type SpecToken =
  | { kind: "label"; text: string }
  | {
      kind: "field";
      /** `b` boolean, `d` number, `s` text, `m` a menu. */
      type: "b" | "d" | "s" | "m";
      /** What comes after `%m.` or `%s.`, for example `view` or `inputOnly`. */
      name: string;
    };

/** Values, which end in front of a `?` or `-`, and words. A backslash can be the last character. */
const PARTS = /%(?:[^ %?\\-]+|\\[^]?)*|(?:[^ %\\]+|\\[^]?)+/g;

/**
 * Splits a block text such as `set %m.view text %s` into words and values.
 *
 * Words are separated by spaces. A `%` starts a new part even in the middle of a word, and a `?` or
 * `-` ends a value. A backslash keeps the next character from having a meaning.
 */
export function splitSpec(spec: string): SpecToken[] {
  return Array.from(spec.matchAll(PARTS), ([part]) =>
    toToken(part.replace(/\\([^])/g, "$1"), part.startsWith("%")),
  );
}

function toToken(text: string, isField: boolean): SpecToken {
  const type = text[1];
  if (isField && (type === "b" || type === "d" || type === "s" || type === "m")) {
    return { kind: "field", type, name: text.slice(3) };
  }
  return { kind: "label", text };
}
