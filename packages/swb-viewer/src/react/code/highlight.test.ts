import { describe, expect, it } from "vitest";

import { highlight } from "./highlight";

const kinds = (code: string, language: "java" | "xml" | "json") =>
  highlight(code, language).map((token) => [code.slice(token.start, token.end), token.kind]);

describe("highlight", () => {
  it("knows the words of Java", () => {
    expect(kinds('@Override int a = new Foo(1.5f); // x\nrun("a\\"b");', "java")).toEqual([
      ["@Override", "annotation"],
      ["int", "keyword"],
      ["new", "keyword"],
      ["Foo", "type"],
      ["1.5f", "number"],
      ["// x", "comment"],
      ["run", "function"],
      ['"a\\"b"', "string"],
    ]);
  });

  it("lets a comment go over several lines and to the end of an unfinished file", () => {
    expect(kinds("/* a\n** b */ x /* c", "java")).toEqual([
      ["/* a\n** b */", "comment"],
      ["/* c", "comment"],
    ]);
  });

  it("knows the parts of XML", () => {
    expect(kinds('<!-- a -->\n<View\n\tandroid:id="@+id/a" />\n</View>', "xml")).toEqual([
      ["<!-- a -->", "comment"],
      ["<View", "tag"],
      ["android:id", "attribute"],
      ['"@+id/a"', "string"],
      ["/>", "tag"],
      ["</View", "tag"],
      [">", "tag"],
    ]);
  });

  it("tells keys from values in JSON", () => {
    expect(kinds('{"a": "b", "c": [1, true]}', "json")).toEqual([
      ['"a"', "attribute"],
      ['"b"', "string"],
      ['"c"', "attribute"],
      ["1", "number"],
      ["true", "keyword"],
    ]);
  });

  it("stays fast on text that is hard to read", () => {
    const hard = `${"/*".repeat(50_000)}${'"\\'.repeat(50_000)}${"<!--".repeat(50_000)}`;
    const start = performance.now();
    highlight(hard, "java");
    highlight(hard, "xml");
    highlight(hard, "json");
    for (const language of ["java", "xml", "json"] as const)
      highlight("a".repeat(500_000), language);

    expect(performance.now() - start).toBeLessThan(1_000);
  });
});
