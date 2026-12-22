import { describe, expect, it } from "vitest";

import { nameOfSource } from "./load";

describe("nameOfSource", () => {
  it.each([
    ["https://example.com/a/my%20notes.swb?download=1#top", "my notes.swb"],
    ["samples/notes.swb", "notes.swb"],
    ["https://example.com/", null],
    ["https://example.com/files/1234", null],
    ["https://example.com/%E0%A4%A.swb", null],
    ["blob:https://example.com/5a1e5c55-0b2c-4f5e-9d53-0d1c8a7e3f11", null],
  ])("finds the name in %s", (link, name) => {
    expect(nameOfSource(link)).toBe(name);
  });

  it("takes the name of a chosen file, and none for bytes", () => {
    expect(nameOfSource(new File([], "garden.swb"))).toBe("garden.swb");
    expect(nameOfSource(new Uint8Array())).toBeNull();
  });
});
