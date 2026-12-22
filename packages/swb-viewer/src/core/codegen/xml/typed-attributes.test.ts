import { describe, expect, it } from "vitest";
import { mentionsAttribute, readTypedAttributes } from "./typed-attributes";

function namesIn(text: string): string[] {
  return [...readTypedAttributes(text).names];
}

describe("readTypedAttributes", () => {
  it("finds the names without their prefix", () => {
    const text = `android:textSize="20sp"\n\tapp:cornerRadius = '4dp' style="@style/Plain"`;
    expect(namesIn(text)).toEqual(["textSize", "cornerRadius", "style"]);
  });

  it("finds the names that generated attributes should not have", () => {
    const { replaced } = readTypedAttributes('tools:replace="android:text, android:hint"');
    expect([...replaced]).toEqual(["android:text", "android:hint"]);
  });

  it("stops at the end of the tag", () => {
    expect(namesIn('android:text="a" /> android:hint="b"')).toEqual(["text"]);
    expect(namesIn('android:text="a > b" > <TextView')).toEqual(["text"]);
  });

  it("knows the prefixes that the author declares", () => {
    expect(namesIn('custom:size="2"')).toEqual([]);
    expect(namesIn('custom:size="2" xmlns:custom="http://example.com"')).toEqual(["size"]);
  });

  it("finds nothing in a text that is not valid XML", () => {
    const damaged = [
      'android:text="a',
      "android:text=a",
      "android:text",
      '="a"',
      'android:text="a < b"',
      'android:text="a & b"',
      'android:text="&nbsp;"',
      'android:text="a" / android:hint="b"',
      '1:text="a"',
    ];
    for (const text of damaged) expect(namesIn(text)).toEqual([]);
    expect(namesIn('android:text="a &amp; b &#33; &#x21;"')).toEqual(["text"]);
  });

  it("finds nothing in an empty text", () => {
    expect(namesIn("")).toEqual([]);
    expect(namesIn(" \n ")).toEqual([]);
  });
});

describe("mentionsAttribute", () => {
  it("only looks for the start of a name", () => {
    expect(mentionsAttribute('app : backgroundTint="#fff"', "background")).toBe(true);
    expect(mentionsAttribute('tools:background="#fff"', "background")).toBe(false);
    expect(mentionsAttribute('android:text="background"', "background")).toBe(false);
  });
});
