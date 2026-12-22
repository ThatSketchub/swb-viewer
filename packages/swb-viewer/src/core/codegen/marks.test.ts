import { describe, expect, it } from "vitest";

import { createCodeMarks, isMarkCharacter, withLineFeeds, withoutMarks } from "./marks";

describe("code marks", () => {
  it("reports where a block ended up", () => {
    const marks = createCodeMarks();
    const value = marks.block("main_onClick", "2", '"hello"');
    const code = `void run() {\n\t${marks.block("main_onClick", "1", `show(${value});`)}\n}`;

    const { text, spans } = marks.finish(code);

    expect(text).toBe('void run() {\n\tshow("hello");\n}');
    expect(spans.map((span) => [span.id, text.slice(span.start, span.end)])).toEqual([
      ["1", 'show("hello");'],
      ["2", '"hello"'],
    ]);
  });

  it("keeps the order of the text for many marks", () => {
    const marks = createCodeMarks();
    const parts = Array.from({ length: 300 }, (_, index) =>
      marks.view(`view${index}`, `<v${index}/>`),
    );

    const { text, spans } = marks.finish(parts.join("\n"));

    expect(spans).toHaveLength(300);
    expect(spans.every((span, index) => text.slice(span.start, span.end) === `<v${index}/>`)).toBe(
      true,
    );
  });

  it("does not mark an empty text", () => {
    const marks = createCodeMarks();

    expect(marks.block("a", "1", "")).toBe("");
    expect(marks.finish("")).toEqual({ text: "", spans: [] });
  });

  it("reads the text of a marked value", () => {
    const marks = createCodeMarks();

    expect(withoutMarks(marks.script("a_b", "1 + 1"))).toBe("1 + 1");
    expect(isMarkCharacter("a")).toBe(false);
  });

  it("survives text that looks like a mark", () => {
    const marks = createCodeMarks();
    const broken = `\uFDD1a\uFDD0b\uFDE5\uFDEFc\uFDD1${marks.view("ok", "d")}\uFDD0`;

    const { text, spans } = marks.finish(broken);

    expect(text).toBe("abcd");
    expect(spans).toEqual([{ kind: "view", id: "ok", start: 3, end: 4 }]);
  });

  it("ends every line with a line feed only", () => {
    const marks = createCodeMarks();
    const code = `${marks.view("one", "a\r")}\nb\rc\r\n\rd\r${marks.view("two", "e\r")}`;

    expect(marks.finish(withLineFeeds(code)).text).toBe("a\nb\nc\n\nd\ne");
  });
});
