import { describe, expect, it } from "vitest";

import { partsOfName } from "./BreakableName";

describe("partsOfName", () => {
  it.each([
    ["overScrollMode", ["over", "Scroll", "Mode"]],
    ["layout_marginTop", ["layout_", "margin", "Top"]],
    ["ic__search.xml", ["ic__", "search.", "xml"]],
    ["center_horizontal|top", ["center_", "horizontal|", "top"]],
    ["androidx.cardview.widget.CardView", ["androidx.", "cardview.", "widget.", "Card", "View"]],
    ["@drawable/ic_search", ["@drawable/", "ic_", "search"]],
    ["_first", ["_", "first"]],
    ["loadURL", ["load", "URL"]],
    ["", []],
  ])("cuts %s only where a line can end", (name, parts) => {
    expect(partsOfName(name)).toEqual(parts);
  });

  it("leaves a very long text in one piece", () => {
    const text = "aB".repeat(100_000);
    expect(partsOfName(text)).toEqual([text]);
  });
});
