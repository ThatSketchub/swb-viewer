import { describe, expect, it } from "vitest";
import { inHashMapOrder, javaFloatText, javaTrim } from "./java-text";

describe("javaFloatText", () => {
  it("writes numbers the way Java does", () => {
    const written = [0, -0, 1, 0.1, -2.5, 45, 100, 0.001, 0.0001, 9999999, 1e7, 3.4028235e38];
    expect(written.map(javaFloatText)).toEqual([
      "0.0",
      "-0.0",
      "1.0",
      "0.1",
      "-2.5",
      "45.0",
      "100.0",
      "0.001",
      "1.0E-4",
      "9999999.0",
      "1.0E7",
      "3.4028235E38",
    ]);
  });

  it("only has the digits that a float can hold", () => {
    expect(javaFloatText(0.30000000000000004)).toBe("0.3");
    expect(javaFloatText(1 / 3)).toBe("0.33333334");
  });

  it("knows the values that are not numbers", () => {
    expect([NaN, Infinity, 1e300, -Infinity].map(javaFloatText)).toEqual([
      "NaN",
      "Infinity",
      "Infinity",
      "-Infinity",
    ]);
  });
});

describe("javaTrim", () => {
  it("removes spaces and control characters, but no other white space", () => {
    expect(javaTrim("\r\n\t main.xml \0")).toBe("main.xml");
    expect(javaTrim("\u00a0main.xml\u2003")).toBe("\u00a0main.xml\u2003");
    expect(javaTrim(" \n ")).toBe("");
  });
});

describe("inHashMapOrder", () => {
  // The expected orders come from a real HashMap.
  it("puts names in the order of a Java HashMap", () => {
    expect(
      inHashMapOrder([
        "android:layout_alignParentTop",
        "android:layout_centerInParent",
        "android:layout_toRightOf",
      ]),
    ).toEqual([
      "android:layout_toRightOf",
      "android:layout_centerInParent",
      "android:layout_alignParentTop",
    ]);
  });

  it("keeps names with the same hash code in the order in which they were added", () => {
    expect(inHashMapOrder(["Aa", "BB"])).toEqual(["Aa", "BB"]);
    expect(inHashMapOrder(["BB", "Aa"])).toEqual(["BB", "Aa"]);
  });

  it("follows the map when it grows", () => {
    const names = `a BB android:layout_alignBaseline AaAa android:layout_centerInParent
      android:layout_alignParentBottom android:layout_alignParentTop BBBB android:layout_below
      android:layout_alignLeft android:layout_alignParentEnd android:layout_toLeftOf
      android:layout_alignBottom AaBB app:layout_behavior`;
    const ordered = `BB a app:layout_behavior android:layout_below android:layout_centerInParent
      android:layout_alignBottom android:layout_alignBaseline android:layout_alignParentBottom
      android:layout_alignParentTop android:layout_alignParentEnd android:layout_alignLeft AaAa BBBB
      android:layout_toLeftOf AaBB`;
    expect(inHashMapOrder(names.split(/\s+/))).toEqual(ordered.split(/\s+/));
  });
});
