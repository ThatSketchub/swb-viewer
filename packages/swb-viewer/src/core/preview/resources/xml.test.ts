import { describe, expect, it } from "vitest";
import { expectQuick } from "../../../../test/support/time";
import { childElements, parseXml, textOf, type XmlElement } from "./xml";

/** An element as `name(attributes)[children]`, which is short enough to compare. */
function outline(element: XmlElement | null): string {
  if (!element) return "nothing";
  const attributes = [...element.attributes].map(([name, value]) => `${name}=${value}`).join(" ");
  const content = childElements(element).map(outline).join(" ");
  return `${element.name}${attributes && `(${attributes})`}${content && `[${content}]`}`;
}

const nested = (depth: number) => "<a>".repeat(depth) + "</a>".repeat(depth);

describe("parseXml", () => {
  it("reads elements, attributes and texts", () => {
    const root = parseXml(`
      <?xml version="1.0" encoding="utf-8"?>
      <!-- A comment with <tags> in it -->
      <resources xmlns:android='http://schemas.android.com/apk/res/android'>
        <color name = "accent" >#ff0000</color>
        <empty/>
      </resources>`);

    expect(outline(root)).toBe(
      "resources(xmlns:android=http://schemas.android.com/apk/res/android)[color(name=accent) empty]",
    );
    expect(textOf(root!).trim()).toBe("#ff0000");
  });

  it("knows the standard entities, characters by number and raw text", () => {
    const root = parseXml(
      `<a b="&lt;&quot;&apos;&gt;">&amp;&#65;&#x42;<![CDATA[<c>&amp;]]> &nbsp; &#0; &#x110000;</a>`,
    );

    expect(root!.attributes.get("b")).toBe(`<"'>`);
    expect(textOf(root!)).toBe("&AB<c>&amp; &nbsp; &#0; &#x110000;");
  });

  it.each([
    ["a document type", `<!DOCTYPE a [<!ENTITY b "c">]><a>&b;</a>`],
    ["an element that stays open", "<a><b></a>"],
    ["an end without a start", "</a>"],
    ["an attribute without quotes", "<a b=c/>"],
    ["a comment that stays open", "<a><!-- </a>"],
    ["raw text that stays open", "<a><![CDATA[ </a>"],
    ["a tag that stays open", "<a b='c'"],
    ["plain text", "no XML at all"],
    ["nothing", ""],
  ])("refuses %s", (_, text) => {
    expect(parseXml(text)).toBeNull();
  });

  it("refuses files that are far too deep or too large", () => {
    expect(parseXml(nested(60))).not.toBeNull();
    expect(parseXml(nested(100_000))).toBeNull();
    expect(parseXml(`<a>${"<b/>".repeat(30_000)}</a>`)).toBeNull();
    expect(parseXml(`<a>${" ".repeat(2_000_000)}</a>`)).toBeNull();
  });

  it("takes no longer for damaged files than for good ones", () => {
    expectQuick(() => {
      for (const part of ["<", "<a ", "&#", '<a b="', "<!--", "<a b= ", "    ", "</", "<a\n"]) {
        parseXml(`<a>${part.repeat(Math.floor(1_900_000 / part.length))}`);
        parseXml(`<a ${part.repeat(Math.floor(1_900_000 / part.length))}`);
      }
    });
  });
});
