import { describe, expect, it } from "vitest";

import { layoutText, type TextLayoutOptions } from "./layout";
import type { TextMeasurer } from "./measure";

/** Every letter is half as wide as the text is high. */
const measurer: TextMeasurer = {
  advance: (text, style) => Array.from(text).length * style.size * 0.5,
  ink: (text, style) => Array.from(text).length * style.size * 0.5,
};

const lay = (text: string, options: Partial<TextLayoutOptions> = {}) =>
  layoutText({ text, style: { size: 10 }, measurer, maxWidth: Infinity, ...options });
const linesOf = (text: string, options: Partial<TextLayoutOptions> = {}) =>
  lay(text, options).lines.map((line) => line.text);

describe("layoutText", () => {
  it("keeps a short text on one line", () => {
    const layout = lay("hello");

    expect(layout.lines.map((line) => line.text)).toEqual(["hello"]);
    expect(layout.width).toBe(25);
    expect(layout.height).toBeCloseTo(13.27, 2);
  });

  it("gives an empty text the height of a line", () => {
    expect(lay("").height).toBeCloseTo(13.27, 2);
  });

  it("breaks between words", () => {
    expect(linesOf("one two three", { maxWidth: 40 })).toEqual(["one two", "three"]);
  });

  it("does not count the space at the end of a line", () => {
    expect(linesOf("one two", { maxWidth: 15 })).toEqual(["one", "two"]);
  });

  it("breaks a word that is wider than the line", () => {
    expect(linesOf("abcdefgh", { maxWidth: 15 })).toEqual(["abc", "def", "gh"]);
  });

  it("always makes progress, even without any room", () => {
    expect(linesOf("abc", { maxWidth: 0 })).toEqual(["a", "b", "c"]);
  });

  it("makes the lines equally long when asked to", () => {
    const text = "aaa bb cc ddddd";

    expect(linesOf(text, { maxWidth: 30 })).toEqual(["aaa bb", "cc", "ddddd"]);
    expect(linesOf(text, { maxWidth: 30, isBalanced: true })).toEqual(["aaa", "bb cc", "ddddd"]);
  });

  it("tells for each paragraph whether it runs from right to left", () => {
    const { lines } = lay("one\n\u05e9\u05dc\u05d5\u05dd one");

    expect(lines.map((line) => line.isRightToLeft)).toEqual([false, true]);
  });

  it("starts a new line at every line break", () => {
    const layout = lay("a\n\nb");

    expect(layout.lines.map((line) => line.text)).toEqual(["a", "", "b"]);
    expect(layout.lines[2]!.baseline - layout.lines[1]!.baseline).toBeCloseTo(11.72, 2);
  });

  it("cuts after the last allowed line", () => {
    expect(linesOf("a\nb\nc", { maxLines: 2 })).toEqual(["a", "b"]);
    expect(linesOf("one two three", { maxWidth: 30, maxLines: 1, hasEllipsis: true })).toEqual([
      "one…",
    ]);
  });

  it("stops at a very long text", () => {
    const layout = lay("word ".repeat(100_000), { maxWidth: 50 });

    expect(layout.lines.length).toBeLessThanOrEqual(1_000);
  });
});
