import { describe, expect, it } from "vitest";

import { cutIntoChunks, lineAt, piecesOf } from "./lines";

describe("cutIntoChunks", () => {
  it("covers every line once", () => {
    const code = Array.from({ length: 150 }, (_, index) => `line ${index + 1}`).join("\n");
    const chunks = cutIntoChunks(code);

    expect(chunks.map((chunk) => [chunk.firstLine, chunk.lineCount])).toEqual([
      [1, 60],
      [61, 60],
      [121, 30],
    ]);
    expect(chunks.map((chunk) => code.slice(chunk.start, chunk.end)).join("\n")).toBe(code);
  });

  it("counts the empty line after a last line break", () => {
    expect(cutIntoChunks("a\n")).toEqual([{ firstLine: 1, lineCount: 2, start: 0, end: 2 }]);
    expect(cutIntoChunks("")).toEqual([{ firstLine: 1, lineCount: 1, start: 0, end: 0 }]);
  });
});

describe("lineAt", () => {
  it("counts the line breaks before a position", () => {
    expect([0, 1, 2, 4].map((position) => lineAt("a\nb\nc", position))).toEqual([1, 1, 2, 3]);
  });
});

describe("piecesOf", () => {
  const tokens = [
    { start: 0, end: 3, kind: "keyword" },
    { start: 4, end: 10, kind: "string" },
  ] as const;

  it("splits at colors and at the selection", () => {
    expect(piecesOf('int "abcd";', tokens, 0, 11, { start: 2, end: 6 })).toEqual([
      { text: "in", kind: "keyword", isSelected: false },
      { text: "t", kind: "keyword", isSelected: true },
      { text: " ", kind: null, isSelected: true },
      { text: '"a', kind: "string", isSelected: true },
      { text: 'bcd"', kind: "string", isSelected: false },
      { text: ";", kind: null, isSelected: false },
    ]);
  });

  it("starts in the middle of a word", () => {
    expect(piecesOf('int "abcd";', tokens, 6, 11, null).map((piece) => piece.text)).toEqual([
      'bcd"',
      ";",
    ]);
  });
});
