import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  canSpread,
  createCanvasMeasurer,
  cssFont,
  MONOSPACE_FONT_STACK,
  type TextMeasurer,
  type TextStyle,
} from "./measure";

/**
 * Letters in the pixels of the canvas, where a text is 250 high. In a text of 10 dp, which is 30 high
 * on a phone, one of them is 0.12 pixels of the phone.
 */
const LETTERS: Record<string, { advance: number; left: number; right: number }> = {
  x: { advance: 125, left: 4, right: 118 },
  o: { advance: 125, left: 8, right: 117 },
  e: { advance: 125, left: 4, right: 113 },
  a: { advance: 125, left: 7, right: 117 },
  n: { advance: 137.46, left: 0, right: 118 },
  f: { advance: 80, left: 0, right: 80 },
  i: { advance: 60, left: 0, right: 60 },
  fi: { advance: 130, left: 0, right: 130 },
  " ": { advance: 28, left: 0, right: 0 },
};
/** Every other letter is 16.5 pixels of the phone wide. */
const OTHER_LETTER = { advance: 137.5, left: 0, right: 125 };
/** How much closer these two stand. */
const KERNING: Record<string, number> = { xe: 5 };

/** Text of any height in a canvas. */
class Canvas {
  getContext() {
    return {
      font: "",
      measureText(text: string) {
        const scale = Number(/([\d.]+)px/.exec(this.font)![1]) / 250;
        let x = 0;
        let left = Infinity;
        let right = -Infinity;
        let before = "";
        for (const name of text.match(/fi|./gu) ?? []) {
          const letter = LETTERS[name] ?? OTHER_LETTER;
          x -= KERNING[before + name] ?? 0;
          if (letter.right > letter.left) {
            left = Math.min(left, x + letter.left);
            right = Math.max(right, x + letter.right);
          }
          x += letter.advance;
          before = name;
        }
        const isEmpty = right < left;
        return {
          width: x * scale,
          actualBoundingBoxLeft: isEmpty ? 0 : -left * scale,
          actualBoundingBoxRight: isEmpty ? 0 : right * scale,
        };
      },
    };
  }
}

describe("a canvas measurer", () => {
  const size = 10;
  let measurer: TextMeasurer;
  /** In pixels of a phone, of which three are one dp. */
  const advance = (text: string, style: Partial<TextStyle> = {}) =>
    measurer.advance(text, { size, ...style }) * 3;
  const ink = (text: string, style: Partial<TextStyle> = {}) =>
    measurer.ink(text, { size, ...style }) * 3;

  beforeEach(() => {
    vi.stubGlobal("OffscreenCanvas", Canvas);
    measurer = createCanvasMeasurer();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("makes every letter a whole number of pixels wide", () => {
    expect(advance("bc")).toBeCloseTo(2 * 17, 5);
    expect(advance("bc", { size: 20 })).toBeCloseTo(2 * 33, 5);
  });

  it("leaves letters alone that change their form beside each other", () => {
    expect(advance("\u0633\u0644")).toBeCloseTo(2 * 16.5, 5);
  });

  it("takes two letters that are drawn as one for a single letter", () => {
    expect(advance("if")).toBeCloseTo(7 + 10, 5);
    expect(advance("fi")).toBeCloseTo(16, 5);
    expect(ink("fix")).toBeCloseTo(16 + 15, 5);
  });

  it("rounds to parts of 64 of a pixel before it rounds to pixels", () => {
    // This letter is 16.495 pixels wide, which is 1055.7 parts. 1056 of them are 16.5 pixels.
    expect(advance("n")).toBeCloseTo(17, 5);
  });

  it("knows that all emoji are equally wide on a phone", () => {
    const width = 1.245 * size * 3;

    for (const emoji of [
      "\u{1F642}",
      "\u2764\uFE0F",
      "\u{1F1E8}\u{1F1ED}",
      "\u{1F44B}\u{1F3FD}",
      "\u{1F469}\u200D\u{1F467}",
    ]) {
      expect(advance(emoji), emoji).toBeCloseTo(width, 5);
      expect(ink(emoji), emoji).toBeCloseTo(Math.ceil(width), 5);
    }
    expect(advance("b\u{1F642}\u{1F642}")).toBeCloseTo(17 + 2 * width, 5);
    // Without the sign for an emoji this heart is a letter.
    expect(advance("\u2764")).toBeCloseTo(16.5, 5);
  });

  it("counts every pixel that the first and the last letter touch", () => {
    // The first letter starts in pixel 0, and the last one ends in the 15th of its own.
    expect(ink("x")).toBeCloseTo(15, 5);
    expect(ink("bx")).toBeCloseTo(17 + 15, 5);
    expect(ink("xb")).toBeCloseTo(15 + 15, 5);
    // The canvas says that this letter reaches 0.04 pixels too far on both sides.
    expect(ink("o")).toBeCloseTo(14 - 1, 5);
    // The last letter needs 14 pixels, and it starts between two others.
    expect(ink("xe")).toBeCloseTo(Math.ceil(15 - 0.6 + 14), 5);
  });

  it("does not count the spaces at the ends of a text", () => {
    expect(ink("   x ")).toBeCloseTo(15, 5);
    expect(ink("  ")).toBe(0);
    expect(ink("")).toBe(0);
  });

  it("gives a monospace text the width that it has on a phone", () => {
    expect(advance("abc", { family: MONOSPACE_FONT_STACK })).toBeCloseTo(3 * 18, 5);
  });
});

it("says what to do when there is no canvas", () => {
  expect(() => createCanvasMeasurer()).toThrow(
    "createCanvasMeasurer() needs a browser. In Node.js, pass a TextMeasurer of your own.",
  );
});

describe("canSpread", () => {
  it("is false for joined letters and for a single letter", () => {
    expect(canSpread("Hello")).toBe(true);
    expect(canSpread("H")).toBe(false);
    expect(canSpread("Hi \u0633\u0644\u0627\u0645")).toBe(false);
  });
});

describe("cssFont", () => {
  it("names the slant, the weight, the size and the font", () => {
    expect(cssFont({ size: 12, weight: 700, italic: true, family: "Leaf" })).toBe(
      "italic 700 12px Leaf",
    );
  });
});
