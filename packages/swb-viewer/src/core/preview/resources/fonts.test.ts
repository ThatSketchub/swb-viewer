import { describe, expect, it } from "vitest";
import { buildProject } from "../../../../test/support/build-project";
import { fontFile } from "../../../../test/support/font";
import { readFontMetrics } from "./font-metrics";
import { findFont, fontMetrics } from "./fonts";

const FOLDER = "data/files/resource";
const FONT = fontFile({ ascent: 900, descent: -300 });

describe("findFont", () => {
  it("finds the files of the author and the fonts for the blocks", () => {
    const project = buildProject({
      files: {
        [`${FOLDER}/font/title.ttf`]: FONT,
        [`${FOLDER}/font/text.otf`]: FONT,
        [`${FOLDER}/drawable/old.ttf`]: FONT,
      },
      resources: { fonts: { "listed.ttf": FONT, "title.ttf": FONT } },
    });

    expect(findFont(project, "title")).toBe(`${FOLDER}/font/title.ttf`);
    expect(findFont(project, "text")).toBe(`${FOLDER}/font/text.otf`);
    expect(findFont(project, "old")).toBe(`${FOLDER}/drawable/old.ttf`);
    expect(findFont(project, "listed")).toMatch(/listed\.ttf$/);
    expect(findFont(project, "missing")).toBeNull();
    expect(findFont(project, "__proto__")).toBeNull();
  });
});

describe("fontMetrics", () => {
  it("reads the heights of a font, and nothing from a damaged one", () => {
    const project = buildProject({
      files: {
        [`${FOLDER}/font/title.ttf`]: FONT,
        [`${FOLDER}/font/damaged.ttf`]: "no font",
      },
    });

    expect(fontMetrics(project, "title")).toEqual({
      ascent: 0.9,
      descent: 0.3,
      top: 0.9,
      bottom: 0.3,
    });
    expect(fontMetrics(project, "damaged")).toBeNull();
    expect(fontMetrics(project, "missing")).toBeNull();
  });
});

describe("readFontMetrics", () => {
  it("prefers the typographic heights when the font asks for it", () => {
    const font = fontFile({
      unitsPerSize: 2000,
      ascent: 1900,
      descent: -500,
      highest: 2100,
      lowest: -600,
      typographic: { ascent: 1600, descent: -400 },
    });

    expect(readFontMetrics(font)).toEqual({ ascent: 0.8, descent: 0.2, top: 1.05, bottom: 0.3 });
  });

  it("refuses files that end too early or have impossible heights", () => {
    expect(readFontMetrics(FONT.subarray(0, 60))).toBeNull();
    expect(readFontMetrics(new Uint8Array(0))).toBeNull();
    expect(readFontMetrics(fontFile({ unitsPerSize: 0, ascent: 1, descent: 0 }))).toBeNull();
    expect(readFontMetrics(fontFile({ ascent: 30_000, descent: 0 }))).toBeNull();
    expect(readFontMetrics(fontFile({ ascent: 0, descent: 0 }))).toBeNull();
  });
});
