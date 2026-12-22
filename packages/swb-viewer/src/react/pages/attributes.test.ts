import { describe, expect, it } from "vitest";

import { colorOf, readAttributes } from "./attributes";

describe("readAttributes", () => {
  it("reads the attributes of one tag only", () => {
    const xml = `<LinearLayout a:id="@+id/x">\n\t<TextView\n\t\ta:text="1 &lt; 2 &amp; 3"\n\t\ta:lines="1"/>\n</LinearLayout>`;

    expect(readAttributes(xml, xml.indexOf("<TextView"))).toEqual([
      { name: "a:text", value: "1 < 2 & 3" },
      { name: "a:lines", value: "1" },
    ]);
    expect(readAttributes(xml, 0)).toEqual([{ name: "a:id", value: "@+id/x" }]);
  });

  it("reads the single quotes that an author can write", () => {
    expect(readAttributes(`<View a:text='say "hi"' a:lines="1"/>`, 0)).toEqual([
      { name: "a:text", value: 'say "hi"' },
      { name: "a:lines", value: "1" },
    ]);
  });

  it("gives up quietly on anything else", () => {
    expect(readAttributes("text", 0)).toEqual([]);
    expect(readAttributes("<View", 0)).toEqual([]);
  });
});

describe("colorOf", () => {
  it("moves the opacity to the end", () => {
    expect(colorOf("#80FF0000")).toBe("#FF000080");
    expect(colorOf("#ff0000")).toBe("#ff0000");
    expect(colorOf("#8f00")).toBe("#f008");
    expect(colorOf("@color/red")).toBeNull();
  });
});
