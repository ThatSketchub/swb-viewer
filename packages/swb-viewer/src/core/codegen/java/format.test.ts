import { describe, expect, it } from "vitest";

import { createCodeMarks } from "../marks";
import { formatJava } from "./format";

function format(code: string): string {
  return formatJava(code, 100_000)!;
}

describe("formatJava", () => {
  it("indents by braces", () => {
    const code = "void run() {\nif (a) {\n   b();\n} else {\nc();\n}\n}";

    expect(format(code)).toBe("void run() {\n\tif (a) {\n\t\tb();\n\t} else {\n\t\tc();\n\t}\n}");
  });

  it("ignores braces in texts, characters and comments", () => {
    const code = `{\na("{ \\" {");\nb('{', '\\'');\n// {\n/* { */\nc();\n}`;

    expect(format(code)).toBe(`{\n\ta("{ \\" {");\n\tb('{', '\\'');\n\t// {\n\t/* { */\n\tc();\n}`);
  });

  it("lets a backslash protect the next letter, also outside of texts", () => {
    expect(format('a(\\{);\nb(\\");\n{\nc();\n}')).toBe('a(\\{);\nb(\\");\n{\n\tc();\n}');
    expect(format('{\na("\\\uFDD1"{");\nb();\n}')).toBe('{\n\ta("\\\uFDD1"{");\n\tb();\n}');
  });

  it("does not change the lines of a text that goes on in the next line", () => {
    expect(format('{\na("one {\n  two }\n  three");\nb();\n}')).toBe(
      '{\n\ta("one {\n  two }\n  three");\n\tb();\n}',
    );
  });

  it("keeps the layout of a long comment", () => {
    expect(format("{\n/* one\n   two\n*/\na();\n}")).toBe("{\n\t/* one\n   two\n*/\n\ta();\n}");
  });

  it("leaves blank lines empty and ends lines with a line feed only", () => {
    expect(format("{\r\n\r\na();\r\n}\r\n")).toBe("{\n\n\ta();\n}\n");
    expect(format("{\r// a note\ra();\r}")).toBe("{\n\t// a note\n\ta();\n}");
  });

  it("does not go below zero when there are too many closing braces", () => {
    expect(format("}\n}\na();")).toBe("}\n}\na();");
  });

  it("puts a mark behind the tabs", () => {
    const marks = createCodeMarks();
    const code = `{\n${marks.block("s", "1", `if (a) {\n${marks.block("s", "2", "b();")}\n}`)}\n}`;

    const { text, spans } = marks.finish(format(code));

    expect(text).toBe("{\n\tif (a) {\n\t\tb();\n\t}\n}");
    expect(spans.map((span) => text.slice(span.start, span.end))).toEqual([
      "if (a) {\n\t\tb();\n\t}",
      "b();",
    ]);
  });

  it("stops adding tabs when nearly every line opens a bracket", () => {
    const lines = format("{\n".repeat(150)).split("\n");

    expect(lines[99]).toBe(`${"\t".repeat(99)}{`);
    expect(lines[149]).toBe(`${"\t".repeat(100)}{`);
  });

  it("gives up when the result would be too long", () => {
    const code = "{\na();\n}";

    expect(formatJava(code, code.length + 1)).toBe("{\n\ta();\n}");
    expect(formatJava(code, code.length)).toBeNull();
    expect(formatJava(code, code.length - 1)).toBeNull();
  });
});
