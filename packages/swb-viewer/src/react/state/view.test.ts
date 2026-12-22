import { describe, expect, it } from "vitest";

import { formatView, parseView, type ViewerView } from "./view";

describe("the view in a link", () => {
  it.each<[string, ViewerView]>([
    ["screen/main/design", { page: "screen", screen: "main", tab: "design" }],
    [
      "screen/main/blocks/button1_onClick",
      { page: "screen", screen: "main", tab: "blocks", script: "button1_onClick" },
    ],
    [
      "screen/main/code/main.xml",
      { page: "screen", screen: "main", tab: "code", file: "main.xml" },
    ],
    ["files/data%2Flogic", { page: "files", file: "data/logic" }],
    ["images", { page: "images" }],
  ])("writes and reads %s", (text, view) => {
    expect(formatView(view)).toBe(text);
    expect(parseView(text)).toEqual(view);
  });

  it("opens the design when the link has no tab", () => {
    expect(formatView({ page: "screen", screen: "main" })).toBe("screen/main/design");
    expect(parseView("screen/main")).toEqual({ page: "screen", screen: "main" });
  });

  it("replaces half of a letter, which no link can hold", () => {
    expect(formatView({ page: "screen", screen: "a\ud800" })).toBe("screen/a%EF%BF%BD/design");
  });

  it("refuses anything else", () => {
    expect(parseView("")).toBeNull();
    expect(parseView("about")).toBeNull();
    expect(parseView("screen")).toBeNull();
    expect(parseView("files/%E0%A4%A")).toBeNull();
  });
});
