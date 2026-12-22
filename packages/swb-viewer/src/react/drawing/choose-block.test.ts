import { describe, expect, it } from "vitest";

import { layoutScript, type LayoutContext } from "../../core/blocks/layout";
import type { Block } from "../../core/types";
import { blockForKey, describeBlock } from "./choose-block";

describe("blockForKey", () => {
  const third = () => 2;

  it("starts with the first block that can be seen", () => {
    expect(blockForKey("Enter", 5, null, third)).toBe(2);
    expect(blockForKey("ArrowDown", 5, null, third)).toBe(2);
    expect(blockForKey("ArrowUp", 5, null, third)).toBe(2);
  });

  it("goes through the script and stays at its ends", () => {
    expect(blockForKey("ArrowDown", 5, 2, third)).toBe(3);
    expect(blockForKey("ArrowUp", 5, 2, third)).toBe(1);
    expect(blockForKey("ArrowDown", 5, 4, third)).toBe(4);
    expect(blockForKey("ArrowUp", 5, 0, third)).toBe(0);
  });

  it("keeps the choice when Enter is pressed again", () => {
    expect(blockForKey("Enter", 5, 2, third)).toBeUndefined();
  });

  it("clears the choice with Escape, but only when there is one", () => {
    expect(blockForKey("Escape", 5, 2, third)).toBeNull();
    expect(blockForKey("Escape", 5, null, third)).toBeUndefined();
  });

  it("leaves the keys that scroll alone", () => {
    for (const key of ["PageDown", "PageUp", "ArrowLeft", "ArrowRight", "Home", "End", " "]) {
      expect(blockForKey(key, 5, 2, third)).toBeUndefined();
    }
    expect(blockForKey("ArrowDown", 0, null, third)).toBeUndefined();
  });
});

describe("describeBlock", () => {
  const context: LayoutContext = {
    measurer: { advance: (text) => text.length * 6, ink: (text) => text.length * 6 },
    menuLabel: () => "View",
    appearanceOf: ({ spec }) => ({ spec, elseLabel: "else", color: "#000" }),
  };
  const block = (values: Partial<Block>): Block => ({
    id: "1",
    opCode: "",
    spec: "",
    type: " ",
    typeName: "",
    color: 0,
    parameters: [],
    subStack1: -1,
    subStack2: -1,
    nextBlock: -1,
    ...values,
  });

  it("reads a block with its values from left to right", () => {
    const blocks = [
      block({ spec: "%m.view set text %s now", parameters: ["title", "@2"], nextBlock: 4 }),
      block({ id: "2", type: "s", spec: "%s join %s", parameters: ["a", "@3"] }),
      block({ id: "3", type: "s", spec: "name" }),
      block({ id: "4", type: "e", spec: "if %b", parameters: [""] }),
    ];
    const { blocks: placed } = layoutScript(blocks, null, context);
    const texts = placed.map((_, index) => describeBlock(placed, index));

    expect(texts).toEqual([
      "Block 1 of 4: View : title set text a join name now",
      "Block 2 of 4: a join name",
      "Block 3 of 4: name",
      "Block 4 of 4: if",
    ]);
  });
});
