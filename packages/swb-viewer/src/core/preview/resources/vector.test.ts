import { describe, expect, it } from "vitest";
import { parseHexColor } from "./colors";
import { vectorDrawableToSvg } from "./vector";

const SQUARE = 'android:pathData="M0,0h24v24h-24z"';

/** Writes a vector picture of 24 by 24 dp. */
const vector = (content: string, attributes = "") => `
  <vector xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:aapt="http://schemas.android.com/aapt"
    android:width="24dp" android:height="24dp"
    android:viewportWidth="48" android:viewportHeight="48" ${attributes}>${content}</vector>`;

/** What stands between the outermost group of the SVG picture. */
function contentOf(xml: string, colors: Record<string, string> = {}): string {
  const svg = vectorDrawableToSvg(xml, (value) => colors[value] ?? parseHexColor(value));
  return svg!.replace(/^<svg[^>]*>/, "").replace("</svg>", "");
}

describe("vectorDrawableToSvg", () => {
  it("keeps the size, the view box and the paths", () => {
    expect(vectorDrawableToSvg(vector(`<path android:fillColor="#80FF0000" ${SQUARE}/>`))).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 48 48" ' +
        'preserveAspectRatio="none"><g fill="none">' +
        '<path d="M0,0h24v24h-24z" fill="#ff0000" fill-opacity="0.502"/></g></svg>',
    );
  });

  it("draws lines with their width, ends and corners", () => {
    const path = `<path android:strokeColor="#000000" android:strokeWidth="2" android:strokeAlpha="0.5"
      android:strokeLineCap="round" android:strokeLineJoin="bevel" android:fillType="evenOdd" ${SQUARE}/>`;

    expect(contentOf(vector(path))).toBe(
      '<g fill="none"><path d="M0,0h24v24h-24z" fill-rule="evenodd" stroke="#000000" ' +
        'stroke-opacity="0.5" stroke-width="2" stroke-linecap="round" stroke-linejoin="bevel"/></g>',
    );
  });

  it("moves groups around their pivot", () => {
    const group = `<group android:pivotX="12" android:pivotY="12" android:rotation="90"
      android:scaleX="2" android:translateX="3"><path android:fillColor="#000000" ${SQUARE}/></group>`;

    expect(contentOf(vector(group))).toContain(
      '<g transform="translate(15 12) rotate(90) scale(2 1) translate(-12 -12)">',
    );
  });

  it("cuts only what comes after a clip path in the same group", () => {
    const content = contentOf(
      vector(`<path android:fillColor="#111111" ${SQUARE}/><clip-path ${SQUARE}/>
        <path android:fillColor="#222222" ${SQUARE}/>`),
    );

    expect(content).toMatch(
      /^<defs><clipPath id="d0">.*<\/clipPath><\/defs><g fill="none"><path[^>]*#111111"\/><g clip-path="url\(#d0\)"><path[^>]*#222222"\/><\/g><\/g>$/,
    );
  });

  it("draws gradients", () => {
    const content = contentOf(
      vector(`<path ${SQUARE}><aapt:attr name="android:fillColor">
        <gradient android:startX="0" android:startY="1" android:endX="2" android:endY="3"
          android:startColor="#ff0000" android:endColor="#800000ff"/></aapt:attr></path>`),
    );

    expect(content).toBe(
      '<defs><linearGradient id="d0" gradientUnits="userSpaceOnUse" spreadMethod="pad" x1="0" y1="1" x2="2" y2="3">' +
        '<stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff" stop-opacity="0.502"/>' +
        '</linearGradient></defs><g fill="none"><path d="M0,0h24v24h-24z" fill="url(#d0)"/></g>',
    );
  });

  it("asks the project for its colors, and paints unknown ones black", () => {
    const paths = `<path android:fillColor="@color/accent" ${SQUARE}/><path android:fillColor="@color/b" ${SQUARE}/>`;

    expect(contentOf(vector(paths), { "@color/accent": "#123456" })).toBe(
      '<g fill="none"><path d="M0,0h24v24h-24z" fill="#123456"/><path d="M0,0h24v24h-24z" fill="#000000"/></g>',
    );
  });

  it("puts a tint over every color, and an opacity over everything", () => {
    const xml = vector(
      `<path android:fillColor="#80ffffff" ${SQUARE}/>`,
      'android:tint="#00ff00" android:alpha="0.5"',
    );

    expect(contentOf(xml)).toBe(
      '<g fill="none" opacity="0.5"><path d="M0,0h24v24h-24z" fill="#00ff00" fill-opacity="0.502"/></g>',
    );
  });

  it.each([
    ["another kind of drawable", "<shape/>"],
    ["a picture without a size", "<vector><path/></vector>"],
    ["damaged text", "<vector"],
  ])("refuses %s", (_, xml) => {
    expect(vectorDrawableToSvg(xml)).toBeNull();
  });

  it.each([
    [
      "path data",
      `<path android:fillColor="#000000" android:pathData="M0 0&quot;/&gt;&lt;script&gt;"/>`,
    ],
    ["a color", `<path android:fillColor="red&quot; onload=&quot;x" ${SQUARE}/>`],
    ["a number", `<group android:rotation="1&quot; onload=&quot;x"><path ${SQUARE}/></group>`],
    [
      "the way a line ends",
      `<path android:strokeColor="#000000" android:strokeWidth="1" android:strokeLineCap="x&quot;y" ${SQUARE}/>`,
    ],
    ["an unknown element", `<script>alert(1)</script><image href="http://example.com"/>`],
  ])("lets no foreign text in through %s", (_, content) => {
    // A color reader that hands everything on must not open a way in either.
    const svg = vectorDrawableToSvg(vector(content), (value) => value)!;

    expect(svg).not.toMatch(/script|onload|image|http:\/\/example|x"y|red/);
    expect(svg.match(/"/g)!.length % 2).toBe(0);
  });
});
