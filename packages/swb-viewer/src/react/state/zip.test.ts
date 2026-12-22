import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";

import { zipText } from "./zip";

const file = (path: string, text: string) => ({ path, text, language: "java" as const, spans: [] });

describe("zipText", () => {
  it("keeps two files with the same path", () => {
    const { bytes } = zipText([file("app/A.java", "first"), file("app/A.java", "second")]);
    const files = unzipSync(bytes);

    expect(strFromU8(files["app/A.java"]!)).toBe("first");
    expect(strFromU8(files["app/A.java (2)"]!)).toBe("second");
  });

  it("leaves out a file whose path is too long, and counts it", () => {
    const { bytes, leftOut } = zipText([
      file(`app/${"a".repeat(70_000)}.java`, "long"),
      file("app/A.java", "short"),
    ]);

    expect(Object.keys(unzipSync(bytes))).toEqual(["app/A.java"]);
    expect(leftOut).toBe(1);
  });
});
