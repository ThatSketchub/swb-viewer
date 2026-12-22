import { describe, expect, it } from "vitest";
import { balanceLines, fillLines, longestStart } from "./line-breaks";

/** Every letter has a width of 1. */
const roomFor = (maxWidth: number) => ({
  maxWidth,
  widthOf: (text: string) => Array.from(text).length,
});
const fill = (text: string, maxWidth: number) => fillLines(text, roomFor(maxWidth), 100);
const balance = (text: string, maxWidth: number) => balanceLines(text, roomFor(maxWidth), 1);

describe("the places where a line can end", () => {
  it("are behind spaces, and not behind a hyphen", () => {
    expect(fill("a well-known plant", 7)).toEqual(["a", "well-kn", "own", "plant"]);
  });

  it("are behind each letter of Chinese, Japanese and Korean", () => {
    expect(fill("你好世界", 3)).toEqual(["你好世", "界"]);
  });

  it("are not in front of the sign that makes an emoji of such a letter", () => {
    const emoji = "\u3297\uFE0F";
    expect(fill(emoji + emoji, 3)).toEqual([emoji, emoji]);
  });

  it("are never in front of a mark that ends a sentence", () => {
    expect(fill("You water it !", 12)).toEqual(["You water", "it !"]);
  });

  it("are in front of the slashes, dots and hyphens of a link", () => {
    expect(fill("https://example.com/green-leaf", 16)).toEqual([
      "https://example",
      ".com/green-leaf",
    ]);
  });
});

describe("balanceLines", () => {
  it("makes all lines but the last one about equally long", () => {
    const text = "aaaa bbb cc dddddd eee";

    expect(fill(text, 11)).toEqual(["aaaa bbb cc", "dddddd eee"]);
    expect(fill("aaa bb cc ddddd", 6)).toEqual(["aaa bb", "cc", "ddddd"]);
    expect(balance("aaa bb cc ddddd", 6)).toEqual(["aaa", "bb cc", "ddddd"]);
  });

  it("has no more lines than needed", () => {
    expect(balance("aaaa bbb cc", 11)).toEqual(["aaaa bbb cc"]);
  });

  it("breaks up a word that is too long, and only that one", () => {
    expect(balance("ab cdefghijkl", 5).join("").replace(" ", "")).toBe("abcdefghijkl");
    expect(balance("ab cdefghijkl", 5).every((line) => line.length <= 5)).toBe(true);
  });

  it("ends without any room", () => {
    expect(balance("abc", 0)).toEqual(["a", "b", "c"]);
  });
});

describe("longestStart", () => {
  it("has at least one letter, and never a part of one", () => {
    const flags = "\u{1F1E8}\u{1F1ED}\u{1F1E8}\u{1F1ED}";

    expect(longestStart("abc", roomFor(2))).toBe("ab");
    expect(longestStart("abc", roomFor(0))).toBe("a");
    expect(longestStart(flags, roomFor(3))).toBe("\u{1F1E8}\u{1F1ED}");
  });
});
