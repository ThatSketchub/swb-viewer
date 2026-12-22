import { describe, expect, it } from "vitest";

import { menuLabel } from "./blocks";
import { componentType } from "./components";

describe("componentType", () => {
  it("knows the name and the menu of a component", () => {
    expect(componentType(2)).toEqual({ type: 2, name: "SharedPreferences", menu: "file" });
    expect(componentType(36)).toEqual({ type: 36, name: "AsyncTask", menu: "asynctask" });
  });

  it("does not know the components of an author's own collection", () => {
    expect(componentType(29)).toBeUndefined();
    expect(componentType(1000)).toBeUndefined();
    expect(componentType(Number.NaN)).toBeUndefined();
  });

  it("has a menu with a name for every component", () => {
    const known = Array.from({ length: 50 }, (_, type) => componentType(type)).filter(Boolean);

    expect(known).toHaveLength(31);
    expect(new Set(known.map((component) => component!.menu)).size).toBe(31);
    for (const component of known) {
      expect(menuLabel(component!.menu)).not.toBe(component!.menu);
    }
  });
});
