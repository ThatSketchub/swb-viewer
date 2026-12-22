// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { addMissingBrowserParts } from "../../../test/support/browser";
import { press, render, type Rendered } from "../../../test/support/render";
import { layoutScript } from "../../core/blocks/layout";
import type { Block } from "../../core/types";
import { BlockScript, scrollToBlock } from "./BlockScript";
import { ZoomArea } from "./ZoomArea";

const blocks = ["1", "2", "3"].map((id, index): Block => ({
  id,
  opCode: "",
  spec: index === 2 ? "do %s" : `do ${id}`,
  type: " ",
  typeName: "",
  color: 0,
  parameters: index === 2 ? ["it"] : [],
  subStack1: -1,
  subStack2: -1,
  nextBlock: index < 2 ? index + 2 : -1,
}));
const layout = layoutScript(blocks, null, {
  measurer: { advance: (text) => text.length * 6, ink: (text) => text.length * 6 },
  menuLabel: () => "",
  appearanceOf: ({ spec }) => ({ spec, elseLabel: "", color: "#000" }),
});

function Script() {
  const [selectedId, onSelect] = useState<string | null>(null);
  return (
    <ZoomArea label="Blocks" scale={1} onScale={() => {}}>
      <BlockScript
        layout={layout}
        scale={1}
        label="Script"
        selectedId={selectedId}
        onSelect={onSelect}
      />
    </ZoomArea>
  );
}

describe("BlockScript", () => {
  let rendered: Rendered;
  beforeAll(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    addMissingBrowserParts();
  });
  afterEach(() => rendered.remove());

  it("lets the keyboard choose a block while the surface has the focus", async () => {
    rendered = await render(<Script />);
    const { element } = rendered;
    const surface = element.querySelector<HTMLElement>("[role=region]")!;
    const spoken = () => element.querySelector("[role=status]")!.textContent;
    surface.focus();

    expect(document.getElementById(surface.getAttribute("aria-describedby")!)?.textContent).toBe(
      "Press Enter or the up and down arrow keys to choose a block. Press Escape to clear the choice.",
    );
    expect(await press("Escape")).toBe(true);
    expect(await press("Enter")).toBe(false);
    expect(spoken()).toBe("Block 1 of 3: do 1");
    await press("ArrowDown");
    expect(spoken()).toBe("Block 2 of 3: do 2");
    expect(element.querySelector(".swb-script-selection")).not.toBeNull();
    expect(await press("Escape")).toBe(false);
    expect(spoken()).toBe("");
    expect(await press("PageDown")).toBe(true);
  });

  it("scrolls to a block that the keyboard chooses", async () => {
    rendered = await render(<Script />);
    const surface = rendered.element.querySelector<HTMLElement>("[role=region]")!;
    place(surface, { top: 0, height: 200 });
    for (const [index, block] of rendered.element.querySelectorAll("[data-block]").entries()) {
      place(block, { top: 20 + index * 500, height: 30 });
    }
    surface.focus();
    await press("Enter");
    expect(surface.scrollTop).toBe(0);
    await press("ArrowDown");
    expect(surface.scrollTop).toBe(20 + 500 + 30 - 200 + 16);
  });

  it("draws a text as wide as in the app", async () => {
    rendered = await render(<Script />);
    const [label, value] = rendered.element.querySelectorAll('[data-block="3"] text');

    expect([label!.textContent, label!.getAttribute("textLength")]).toEqual(["do", "12"]);
    expect([value!.textContent, value!.getAttribute("textLength")]).toEqual(["it", "12"]);
  });

  it("cuts off what is larger than its field, as the app does", async () => {
    rendered = await render(<Script />);
    const [field] = layout.blocks[2]!.fields;
    const drawn = rendered.element.querySelector('[data-block="3"] > svg');

    expect(drawn?.textContent).toBe("it");
    expect(Number(drawn?.getAttribute("width"))).toBe(field!.width);
    expect(Number(drawn?.getAttribute("height"))).toBe(field!.height);
  });
});

describe("scrollToBlock", () => {
  const scroll = (top: number, height: number) => {
    const surface = place(document.createElement("div"), { top: 100, height: 200 });
    surface.scrollTop = 1000;
    scrollToBlock(surface, place(document.createElement("div"), { top, height }));
    return surface.scrollTop - 1000;
  };

  it("moves no further than needed", () => {
    expect(scroll(150, 30)).toBe(0);
    expect(scroll(80, 30)).toBe(-36);
    expect(scroll(290, 30)).toBe(36);
  });

  it("shows the top of a block that is higher than the surface", () => {
    expect(scroll(120, 900)).toBe(0);
    expect(scroll(260, 900)).toBe(76);
  });
});

/** Gives an element a place in the window, because jsdom does not lay out anything. */
function place<T extends Element>(element: T, { top, height }: { top: number; height: number }): T {
  element.getBoundingClientRect = () => new DOMRect(0, top, 100, height);
  return element;
}
