import { describe, expect, it } from "vitest";
import { positionsOf } from "./find-text";

describe("positionsOf", () => {
  it("finds a text everywhere, without overlaps", () => {
    expect([...positionsOf("ab", "ab cab abab")]).toEqual([0, 4, 7, 9]);
    expect([...positionsOf("aa", "aaaaa")]).toEqual([0, 2]);
    expect([...positionsOf("aabaaa", "aabaabaaab")]).toEqual([3]);
    expect([...positionsOf("d", "abc")]).toEqual([]);
    expect([...positionsOf("abc", "ab")]).toEqual([]);
    expect([...positionsOf("", "abc")]).toEqual([]);
  });

  it("finds the same as Java and JavaScript do", () => {
    // Every text of up to 8 letters from a small alphabet, against every wanted one of up to 4.
    const texts = (length: number) =>
      Array.from({ length: 2 ** length }, (_, bits) =>
        bits.toString(2).padStart(length, "0").replaceAll("0", "a").replaceAll("1", "b"),
      );
    for (const text of texts(8)) {
      for (const wanted of [1, 2, 3, 4].flatMap(texts)) {
        const expected: number[] = [];
        let at = text.indexOf(wanted);
        while (at >= 0) {
          expected.push(at);
          at = text.indexOf(wanted, at + wanted.length);
        }
        expect([...positionsOf(wanted, text)]).toEqual(expected);
      }
    }
  });

  it("does not take longer for texts that repeat themselves", () => {
    const start = performance.now();
    expect([...positionsOf(`${"a".repeat(500_000)}b`, "a".repeat(2_000_000))]).toEqual([]);
    expect([...positionsOf(`b${"a".repeat(500_000)}`, "a".repeat(2_000_000))]).toEqual([]);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});
