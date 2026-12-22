import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Shape } from "../../src/core/preview/types";
import { ScreenDrawing } from "../../src/react/drawing/ScreenDrawing";

const assets = {
  imageUrl: (name: string) => `blob:${name}`,
  fontFamily: (name: string) => (name === "title" ? "Own Title" : null),
};

/** The markup of a screen that has only this shape on it. */
function draw(shape: Shape): string {
  const root = {
    key: "screen",
    label: "Screen",
    view: null,
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    shapes: [shape],
    children: [],
    clip: false,
    scroll: "none" as const,
  };
  const screen = { width: 100, height: 100, root, notes: [] };
  return renderToStaticMarkup(
    <ScreenDrawing screen={screen} assets={assets} scale={1} label="Main" />,
  );
}

describe("a drawn rectangle", () => {
  it("never has an oval in place of a round corner", () => {
    const pill = draw({ kind: "rect", x: 0, y: 0, width: 80, height: 20, radius: 50 });
    const corners: [number, number, number, number] = [50, 0, 0, 4];
    const other = draw({ kind: "rect", x: 0, y: 0, width: 80, height: 20, radius: corners });

    expect(pill).toContain('rx="10"');
    expect(other).toContain('d="M10 0H80');
  });

  it("also limits the corners of a picture", () => {
    const clip = { x: 0, y: 0, width: 60, height: 40, radius: 99 };

    expect(
      draw({ kind: "image", name: "leaf", x: 0, y: 0, width: 60, height: 60, clip }),
    ).toContain('rx="20"');
  });
});

describe("a drawn text", () => {
  const text = { kind: "text", text: "Hello", x: 10, y: 20, size: 12, color: "#000000" } as const;

  it("is as wide as in the app, unless its letters are joined", () => {
    expect(draw({ ...text, width: 30 })).toContain('textLength="30"');
    expect(draw({ ...text, text: "\u0633\u0644\u0627\u0645", width: 30 })).not.toContain(
      "textLength",
    );
  });

  it("stands at the side that its place names, also from right to left", () => {
    const anchorOf = (shape: Partial<Extract<Shape, { kind: "text" }>>) =>
      /text-anchor="(\w+)"/.exec(draw({ ...text, ...shape }))![1];

    expect(anchorOf({})).toBe("start");
    expect(anchorOf({ align: "right" })).toBe("end");
    expect(anchorOf({ align: "center", isRightToLeft: true })).toBe("middle");
    expect(anchorOf({ isRightToLeft: true })).toBe("end");
    expect(anchorOf({ align: "right", isRightToLeft: true })).toBe("start");
    expect(draw({ ...text, isRightToLeft: true })).toContain('direction="rtl"');
  });

  it("has the font of the project, or one whose letters are equally wide", () => {
    expect(draw({ ...text, font: "title" })).toContain("font-family:Own Title");
    expect(draw({ ...text, isMonospace: true })).toContain("Droid Sans Mono");
    expect(draw({ ...text, font: "missing" })).not.toContain("Own Title");
  });
});
