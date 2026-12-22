import { describe, expect, it } from "vitest";
import { barsOf, menuArrow, shapePaths, type BlockShape } from "./shapes";

const outline = (shape: BlockShape, width: number, top: number, stack1 = 0, stack2 = 0) =>
  shapePaths(shape, width, top, stack1, stack2).outline;

const joined = (...parts: string[]) => parts.join("");

/** The upper edge of a block that is 50 or 90 wide, from its notch to the right. */
const TOP_50 = "M18 3L28 3L31 0L47 0L50 3";
const TOP_90 = "M18 3L28 3L31 0L87 0L90 3";
/** The corner at the top left, and the edge from there to the notch. */
const TOP_LEFT = "L0 3L3 0L15 0Z";

describe("shapePaths", () => {
  it("draws a statement with a notch above and below", () => {
    expect(outline("statement", 50, 20)).toBe(
      joined(TOP_50, "L50 17L47 20L31 20L28 23L18 23L15 20L3 20L0 17", TOP_LEFT),
    );
  });

  it("draws the last block of a script without a notch below", () => {
    expect(outline("cap", 50, 20)).toBe(joined(TOP_50, "L50 17L47 20L3 20L0 17", TOP_LEFT));
  });

  it("draws the block at the top of a script with a round hat", () => {
    expect(outline("header", 90, 24)).toBe(
      joined("M87 6L90 9L90 21L87 24L31 24L28 27L18 27L15 24L3 24L0 21L0 6", "A30 6 0 0 1 60 6Z"),
    );
  });

  it("draws a loop around the blocks inside it", () => {
    // The floor is at 20 + 12 - 3 = 29, and the bar below it is 15 high.
    expect(outline("loop", 90, 20, 12)).toBe(
      joined(
        TOP_90,
        "L90 17L87 20L46 20L43 23L33 23L30 20L17 20L15 22",
        "L15 27L17 29L87 29L90 32",
        "L90 41L87 44L31 44L28 47L18 47L15 44L3 44L0 41",
        TOP_LEFT,
      ),
    );
  });

  it("draws an if-else around both of its parts", () => {
    // The first floor is at 20 + 23 - 3 = 40. The bar in the middle ends at 55. The second floor is
    // at 55 + 12 - 3 = 64, and the bar below it ends at 79.
    expect(outline("ifElse", 90, 20, 23, 12)).toBe(
      joined(
        TOP_90,
        "L90 17L87 20L46 20L43 23L33 23L30 20L17 20L15 22",
        "L15 38L17 40L87 40L90 43",
        "L90 52L87 55L46 55L43 58L33 58L30 55L17 55L15 57",
        "L15 62L17 64L87 64L90 67",
        "L90 76L87 79L31 79L28 82L18 82L15 79L3 79L0 76",
        TOP_LEFT,
      ),
    );
  });

  it("draws the values", () => {
    expect(outline("boolean", 25, 14)).toBe("M0 7L7 0L18 0L25 7L18 14L7 14Z");
    expect(outline("number", 30, 18)).toBe(
      joined("M9 0L21 0", "A9 9 0 0 1 21 18", "L9 18", "A9 9 0 0 1 9 0Z"),
    );
    expect(outline("rectangle", 30, 18)).toBe("M0 18L0 0L30 0L30 18L0 18Z");
    expect(outline("menu", 30.25, 14)).toBe("M0 14L0 0L30.25 0L30.25 14L0 14Z");
  });

  it("rounds to a hundredth, so that the paths stay short", () => {
    expect(outline("rectangle", 30.123456, 18)).toBe("M0 18L0 0L30.12 0L30.12 18L0 18Z");
    expect(outline("boolean", 25.005, 13)).toBe("M0 6.5L6.5 0L18.51 0L25.01 6.5L18.51 13L6.5 13Z");
  });

  it("puts the dark and light lines inside the block, half their own width from its edge", () => {
    const { shadow, highlight } = shapePaths("rectangle", 30, 18, 0, 0);
    expect(shadow).toBe("M29.67 0L29.67 17.67L0 17.67");
    expect(highlight).toBe("M0.5 17.5L0.5 0.5L29.5 0.5");
  });

  it("draws lines along every bar of a loop", () => {
    const { shadow, highlight } = shapePaths("loop", 90, 20, 12, 0);
    expect(shadow).toBe(
      joined(
        "M89.67 3L89.67 17",
        "M90 16.67L87 19.67L46 19.67L43 22.67L33 22.67L30 19.67L17 19.67",
        "M17 19.67L14.67 22L14.67 27",
        "M89.67 32L89.67 41",
        "M90 40.67L87 43.67L31 43.67L28 46.67L18 46.67L15 43.67L3 43.67",
      ),
    );
    expect(highlight).toBe(
      joined("M18 3.5L28 3.5L31 0.5L87 0.5", "M17 29.5L87 29.5", "M0.5 41L0.5 3L3 0.5L15 0.5"),
    );
  });

  it("leaves gaps between the light and the dark line of a value with round ends", () => {
    const { shadow, highlight } = shapePaths("number", 100, 40, 0, 0);
    expect(shadow).toBe(
      "M97.01 9.92A19.83 19.83 0 0 1 79.83 39.67L20.17 39.67A19.83 19.83 0 0 1 10.25 37.01",
    );
    expect(highlight).toBe(
      "M3.15 30.13A19.75 19.75 0 0 1 20.25 0.5L79.75 0.5A19.75 19.75 0 0 1 89.63 3.15",
    );
  });

  it("gives the block at the top of a script no light lines", () => {
    expect(shapePaths("header", 90, 24, 0, 0).highlight).toBe("");
  });

  it("gives every shape an outline that closes, and only numbers in it", () => {
    const shapes: BlockShape[] = [
      "statement",
      "cap",
      "header",
      "loop",
      "ifElse",
      "boolean",
      "number",
      "rectangle",
      "menu",
    ];
    for (const shape of shapes) {
      const paths = shapePaths(shape, 123.4, 28, 12, 40);
      expect(paths.outline, shape).toMatch(/^M[-\d. LA]+Z$/);
      for (const line of [paths.shadow, paths.highlight]) {
        expect(line, shape).toMatch(/^[-\d. MLA]*$/);
      }
    }
  });
});

describe("barsOf", () => {
  it("leaves room for the blocks inside, which reach into the next bar with their notch", () => {
    expect(barsOf("statement", 20, 12, 12)).toEqual([{ top: 0, bottom: 20 }]);
    expect(barsOf("loop", 20, 23, 12)).toEqual([
      { top: 0, bottom: 20 },
      { top: 40, bottom: 55 },
    ]);
    expect(barsOf("ifElse", 20, 23, 12)).toEqual([
      { top: 0, bottom: 20 },
      { top: 40, bottom: 55 },
      { top: 64, bottom: 79 },
    ]);
  });
});

describe("menuArrow", () => {
  it("points down at the right side of the menu", () => {
    expect(menuArrow(40)).toBe("M30 4h6l-3 6Z");
  });
});
