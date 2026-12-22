import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const styles = readFileSync(new URL("./base.css", import.meta.url), "utf8");

function rulesOf(selector: string): string[] {
  const start = styles.indexOf(`${selector} {`);
  expect(start).toBeGreaterThanOrEqual(0);
  const rules = styles.slice(styles.indexOf("{", start) + 1, styles.indexOf("}", start));
  return rules
    .split(";")
    .map((rule) => rule.trim())
    .filter((rule) => rule !== "");
}

describe("the dark colors", () => {
  it("are the same for a dark theme and for a dark device whose theme is not known yet", () => {
    const dark = rulesOf(':where(.swb-viewer[data-theme="dark"])');

    expect(dark).toContain("color-scheme: dark");
    expect(rulesOf(':where(.swb-viewer[data-theme="system"])')).toEqual(dark);
  });
});
