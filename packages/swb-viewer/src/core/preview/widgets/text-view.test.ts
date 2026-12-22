import { describe, expect, it } from "vitest";

import { buildProject } from "../../../../test/support/build-project";
import {
  Gravity,
  view,
  type SwbDescription,
  type ViewClass,
  type ViewDescription,
  type ViewProperties,
} from "../../../../test/support/build-swb";
import { fontFile } from "../../../../test/support/font";
import { pngFile } from "../../../../test/support/png";
import type { TextMeasurer } from "../../text/measure";
import { readExtraAttributes } from "../resources/attributes";
import { findFont } from "../resources/fonts";
import { createPreviewContext } from "../resources/resources";
import type { Shape } from "../types";
import type { Limit } from "../widget";
import { widgetFor } from "../widgets";

/** Every letter is half as wide as the text is high. */
const advance: TextMeasurer["advance"] = (text, { size }) => Array.from(text).length * size * 0.5;
const measurer: TextMeasurer = { advance, ink: advance };

type Size = [width: number, height: number];

/** Measures and draws a view with the id `it`. It may be `size`, or wants to be as it likes. */
function showView(views: ViewDescription[], size?: Size, app: SwbDescription = {}) {
  const project = buildProject({ ...app, layouts: { "main.xml": views } });
  const node = project.layouts["main.xml"]!.all.find(({ id }) => id === "it")!;
  const attributes = readExtraAttributes(node).all;
  const familyOf = (name: string) => findFont(project, name) && `Own ${name}`;
  const context = createPreviewContext(project, measurer, familyOf);
  const input = { view: node, attributes, context };
  const widget = widgetFor(node)!;
  const limits = (size ?? [360, 640]).map((length): Limit => ({
    mode: size ? "exactly" : "atMost",
    size: length,
  }));
  const { width, height } = widget.measure(input, limits[0]!, limits[1]!);
  const shapes = widget.draw(input, width, height);
  return { width, height, shapes, texts: textsIn(shapes) };
}

function show(className: ViewClass, properties: ViewProperties, size?: Size, app?: SwbDescription) {
  return showView([view(className, "it", properties)], size, app);
}

type TextShape = Extract<Shape, { kind: "text" }>;

function textsIn(shapes: Shape[]): TextShape[] {
  return shapes.filter((shape) => shape.kind === "text");
}

const lineTexts = (texts: TextShape[]) => texts.map(({ text }) => text);

/** A picture of 48 by 48 pixels, which an app shows with 24 by 24 dp. */
const LEAF = pngFile({ width: 48, height: 48, pixels: new Uint8Array(48 * 48 * 4).fill(255) });
const WITH_LEAF: SwbDescription = { resources: { images: { "leaf.png": LEAF } } };

describe("a text view", () => {
  it("is as large as its text", () => {
    const { width, height, texts } = show("TextView", { text: "Hello" });

    expect(width).toBe(30);
    // The pixels of a phone round the height of 12 sp up to 49 thirds of a dp.
    expect(height).toBeCloseTo(16.33, 2);
    expect(texts).toEqual([
      { kind: "text", text: "Hello", x: 0, y: 13, width: 30, size: 12, color: "#000000" },
    ]);
  });

  it("has gray text of 14 sp when the project does not say anything else", () => {
    // Sketchware does not save the text of this type, so the author typed it.
    const properties = { convert: "TextView", inject: 'android:text="Hi"' };
    const { texts } = show("ProgressBar", properties);

    expect(texts).toMatchObject([{ text: "Hi", size: 14, color: "#0000008a" }]);
  });

  it("continues a long text on the next line", () => {
    const text = "one two three four five";
    const { width, height, texts } = show("TextView", { text, textSize: 40 });

    expect(lineTexts(texts)).toEqual(["one two three four", "five"]);
    expect(width).toBe(360);
    expect(height).toBeGreaterThan(80);
    expect(texts[1]!.y - texts[0]!.y).toBeCloseTo(47, 0);
  });

  it("cuts off a single line with an ellipsis", () => {
    const text = "one two three four five six";
    const { height, texts } = show("TextView", { text, singleLine: true, textSize: 40 });

    expect(lineTexts(texts)).toEqual(["one two three fou…"]);
    expect(height).toBeCloseTo(53.33, 2);
  });

  it("keeps room for the lines that the author asked for", () => {
    const oneLine = show("TextView", { text: "Hello" });
    const threeLines = show("TextView", { text: "Hello", line: 3 });

    expect(threeLines.height - oneLine.height).toBeCloseTo(2 * 14, 2);
    expect(lineTexts(show("TextView", { text: "a\nb\nc", line: 2 }).texts)).toEqual(["a", "b"]);
  });

  it("follows the extra attributes for lines", () => {
    const text = "a\nb\nc";
    const twoLines = show("TextView", { text, inject: 'android:maxLines="2"' });
    const spaced = show("TextView", { text, inject: 'android:lineSpacingExtra="6dp"' });
    const cut = show("TextView", {
      text: "one two three four five",
      textSize: 40,
      inject: 'android:maxLines="1" android:ellipsize="end"',
    });

    expect(lineTexts(twoLines.texts)).toEqual(["a", "b"]);
    expect(spaced.texts[1]!.y - spaced.texts[0]!.y).toBeCloseTo(20, 2);
    expect(lineTexts(cut.texts)).toEqual(["one two three fou…"]);
  });

  it.each([
    ["a\n\nb", 2, ["a", "…"]],
    ["Hi\nHi", 1, ["Hi…"]],
    ["Hi\n", 1, ["Hi"]],
    ["one\n  two\nthree", 2, ["one", "  two…"]],
  ])("ends the last line of %j with an ellipsis when more follows", (text, maxLines, lines) => {
    const inject = `android:maxLines="${maxLines}" android:ellipsize="end"`;

    expect(lineTexts(show("TextView", { text, inject }, [360, 100]).texts)).toEqual(lines);
  });

  it("puts the text where the gravity says", () => {
    const placeWith = (gravity: number) => {
      const { x, y, align } = show("TextView", { text: "Hi", gravity }, [100, 50]).texts[0]!;
      return { x, y: Math.round(y), align };
    };

    expect(placeWith(0)).toEqual({ x: 0, y: 13 });
    expect(placeWith(Gravity.center)).toEqual({ x: 50, y: 30, align: "center" });
    expect(placeWith(Gravity.right | Gravity.bottom)).toEqual({ x: 100, y: 47, align: "right" });
    // A gravity for one direction puts the text at the start of the other one.
    expect(placeWith(Gravity.centerHorizontal)).toEqual({ x: 50, y: 13, align: "center" });
    expect(placeWith(Gravity.centerVertical)).toEqual({ x: 0, y: 30 });
  });

  it("moves a text only by whole pixels", () => {
    const { texts } = show("TextView", { text: "Hi", gravity: Gravity.centerVertical }, [40, 20]);

    // Of the 11 pixels that are left, Android puts 5 above the text.
    expect(texts[0]!.y).toBeCloseTo(13 + 5 / 3, 2);
  });

  it("does not draw lines that lie outside of the view", () => {
    const text = "a\nb\nc\nd";

    expect(lineTexts(show("TextView", { text }, [40, 32]).texts)).toEqual(["a", "b"]);
    const atTheEnd = show("TextView", { text, gravity: Gravity.bottom }, [40, 32]);
    expect(lineTexts(atTheEnd.texts)).toEqual(["c", "d"]);
  });

  it("keeps its padding free and draws its background everywhere", () => {
    const properties = { text: "Hi", padding: 8, backgroundColor: 0xff3f51b5 | 0 };
    const { width, height, shapes } = show("TextView", properties);

    expect(width).toBe(12 + 16);
    expect(height).toBeCloseTo(16.33 + 16, 2);
    expect(shapes).toEqual([
      { kind: "rect", x: 0, y: 0, width, height, fill: "#3f51b5" },
      expect.objectContaining({ kind: "text", x: 8, y: 21 }),
    ]);
  });

  it("is never smaller than the picture behind it", () => {
    const { width, height, shapes } = show(
      "TextView",
      { text: "H", backgroundResource: "leaf" },
      undefined,
      WITH_LEAF,
    );

    expect([width, height]).toEqual([24, 24]);
    expect(shapes[0]).toMatchObject({ kind: "image", name: "leaf", width: 24, height: 24 });
  });

  it("knows bold and italic letters", () => {
    expect(show("TextView", { text: "Hi", textType: 1 }).texts[0]).toMatchObject({ weight: 700 });
    expect(show("TextView", { text: "Hi", textType: 2 }).texts[0]).toMatchObject({ italic: true });
    const typed = show("TextView", { text: "Hi", inject: 'android:textStyle="bold|italic"' });
    expect(typed.texts[0]).toMatchObject({ weight: 700, italic: true });
  });

  it("uses a font only when an attribute names it", () => {
    const typed = show("TextView", { text: "Hi", inject: 'android:fontFamily="@font/title"' });

    expect(typed.texts[0]).toMatchObject({ font: "title" });
    // The app never gets to see the font from the properties.
    expect(show("TextView", { text: "Hi", textFont: "title" }).texts[0]).not.toHaveProperty("font");
  });

  it("has the font of the theme when it names none itself", () => {
    const app: SwbDescription = {
      files: {
        "data/files/resource/values/styles.xml": `<resources><style name="AppTheme">
            <item name="android:fontFamily">@font/title</item></style></resources>`,
      },
    };
    const inject = 'android:fontFamily="sans-serif"';

    expect(show("TextView", { text: "Hi" }, undefined, app).texts[0]).toMatchObject({
      font: "title",
    });
    expect(show("TextView", { text: "Hi", inject }, undefined, app).texts[0]).not.toHaveProperty(
      "font",
    );
  });

  it("knows the font whose letters are all equally wide", () => {
    const typeface = show("TextView", { text: "Hi", inject: 'android:typeface="monospace"' });
    const family = show("TextView", { text: "Hi", inject: 'android:fontFamily="monospace"' });

    expect(typeface.texts[0]).toMatchObject({ isMonospace: true });
    expect(family.texts[0]).toMatchObject({ isMonospace: true });
  });

  it("is as high as its own font says", () => {
    const app: SwbDescription = {
      files: {
        "data/files/resource/font/title.ttf": fontFile({ ascent: 1000, descent: -500 }),
      },
    };
    const inject = 'android:fontFamily="@font/title"';

    // The first line is 10 dp above its baseline, and each of the others stands 15 dp lower.
    const { height, texts } = show(
      "TextView",
      { text: "a\nb", textSize: 10, inject },
      undefined,
      app,
    );
    expect(texts.map(({ y }) => y)).toEqual([10, 25]);
    expect(height).toBe(30);
  });

  it("gives letters of other scripts and pictures between them more room", () => {
    const heightOf = (text: string) => show("TextView", { text, textSize: 10 }).height;

    expect(heightOf("Hello")).toBeCloseTo(41 / 3, 2);
    expect(heightOf("你好")).toBeCloseTo(45 / 3, 2);
    expect(heightOf("\u0928\u092e")).toBeCloseTo(42 / 3, 2);
    // An emoji is not higher than the letters beside it.
    expect(heightOf("Hi \u{1F331}")).toBeCloseTo(41 / 3, 2);
    expect(heightOf("Hi \u3030\uFE0F")).toBeCloseTo(41 / 3, 2);
  });

  it("starts at the right side when it runs from right to left", () => {
    const placeWith = (gravity: number) => {
      const { x, align, isRightToLeft } = show(
        "TextView",
        { text: "\u05e9\u05dc\u05d5\u05dd", gravity },
        [100, 50],
      ).texts[0]!;
      return { x, align, isRightToLeft };
    };

    expect(placeWith(0)).toEqual({ x: 100, align: "right", isRightToLeft: true });
    expect(placeWith(Gravity.left)).toEqual({ x: 0, isRightToLeft: true });
    expect(placeWith(Gravity.center)).toEqual({ x: 50, align: "center", isRightToLeft: true });
  });

  it("makes its lines equally long, unlike a button", () => {
    const properties = { text: "aaa bb cc ddddd", textSize: 10 };

    expect(lineTexts(show("TextView", properties, [30, 100]).texts)).toEqual([
      "aaa",
      "bb cc",
      "ddddd",
    ]);
    const inject =
      'android:background="#ffffff" android:minWidth="0dp" android:textAllCaps="false"';
    const button = show("Button", { ...properties, inject }, [30, 100]);
    expect(lineTexts(button.texts)).toEqual(["aaa bb", "cc", "ddddd"]);
  });

  it("follows the attributes for capitals, letter spacing and size", () => {
    const inject = 'android:textAllCaps="true" android:letterSpacing="0.1" android:textSize="20sp"';
    const { width, texts } = show("TextView", { text: "Hi", inject });

    expect(texts).toMatchObject([{ text: "HI", size: 20, letterSpacing: 2 }]);
    expect(width).toBe(2 * (10 + 2));
  });

  it("reads texts and colors from the resources", () => {
    const app: SwbDescription = {
      files: {
        "data/files/resource/values/strings.xml":
          '<resources><string name="hello">Good morning</string></resources>',
        "data/files/resource/values/colors.xml":
          '<resources><color name="leaf">#2e7d32</color></resources>',
      },
    };
    const properties = { text: "@string/hello", resTextColor: "@color/leaf" };

    expect(show("TextView", properties, undefined, app).texts).toMatchObject([
      { text: "Good morning", color: "#2e7d32" },
    ]);
  });

  it("puts pictures beside the text", () => {
    const inject = 'android:drawableLeft="@drawable/leaf" android:drawablePadding="6dp"';
    const { width, height, shapes } = show(
      "TextView",
      { text: "Hi", inject },
      undefined,
      WITH_LEAF,
    );

    expect([width, height]).toEqual([24 + 6 + 12, 24]);
    expect(shapes).toMatchObject([
      { kind: "image", name: "leaf", x: 0, y: 0, width: 24, height: 24 },
      { kind: "text", x: 30 },
    ]);
  });

  it("does not follow a text without end", () => {
    const { height, texts } = show("TextView", { text: "word ".repeat(100_000) });

    expect(height).toBe(640);
    expect(texts.length).toBeLessThan(60);
  });
});

describe("a clock with digits", () => {
  it("always shows the same time", () => {
    const timeOf = (convert: string) => lineTexts(show("ProgressBar", { convert }).texts);

    expect(timeOf("DigitalClock")).toEqual(["10:10 AM"]);
    expect(timeOf("TextClock")).toEqual(["10:10 AM"]);
    expect(timeOf("Chronometer")).toEqual(["00:00"]);
  });
});

describe("a text field", () => {
  const PURPLE = 0xff673ab7 | 0;

  it("has a line below its text", () => {
    const app: SwbDescription = { info: { colors: { controlNormal: 0xff57beee | 0 } } };
    const { width, height, shapes } = show("EditText", { text: "Hello" }, undefined, app);

    expect(width).toBe(4 + 30 + 4);
    expect(height).toBeCloseTo(10 + 16.33 + 11, 2);
    expect(shapes).toMatchObject([
      { kind: "rect", x: 4, y: height - 9, width: 30, height: 1, fill: "#57beee" },
      { kind: "text", text: "Hello", x: 4, y: expect.closeTo(10 + 13, 2) },
    ]);
  });

  it("shows its hint while it is empty", () => {
    const properties = { hint: "Your name", hintColor: 0xff607d8b | 0 };

    expect(show("EditText", properties).texts).toMatchObject([
      { text: "Your name", color: "#607d8b" },
    ]);
    expect(show("EditText", { ...properties, text: "Ada" }).texts).toMatchObject([{ text: "Ada" }]);
  });

  it("keeps room for a hint that is longer than its text", () => {
    expect(show("EditText", { text: "Ada", hint: "Your name" }).width).toBe(4 + 9 * 6 + 4);
  });

  it("loses the line and its room with an own background", () => {
    const { width, height, shapes } = show("EditText", { text: "Hello", backgroundColor: PURPLE });

    expect(width).toBe(30);
    expect(height).toBeCloseTo(16.33, 2);
    expect(shapes).toMatchObject([
      { kind: "rect", x: 0, y: 0, width, height, fill: "#673ab7" },
      { kind: "text", x: 0 },
    ]);
  });

  it("puts its text in the middle of its height", () => {
    const { texts } = show("EditText", { text: "Hello", backgroundColor: PURPLE }, [100, 50]);

    expect(texts[0]).toMatchObject({ x: 0 });
    expect(texts[0]!.y).toBeCloseTo(13 + 16.67, 2);
  });

  it("hides a password", () => {
    const textPassword = 0x81;

    expect(lineTexts(show("EditText", { text: "secret", inputType: textPassword }).texts)).toEqual([
      "••••••",
    ]);
    const typed = show("EditText", { text: "1234", inject: 'android:inputType="numberPassword"' });
    expect(lineTexts(typed.texts)).toEqual(["••••"]);
  });

  it("has one line for numbers and many for a text", () => {
    const number = 2;
    const long = { text: "12345 67890", textSize: 100 };

    expect(show("EditText", { ...long, inputType: number }).height).toBeLessThan(160);
    expect(show("EditText", long).height).toBeGreaterThan(240);
  });

  it("leaves the frame to a text input layout around it", () => {
    const inLayout = (style: string) => {
      const field = view("EditText", "it", { text: "Hello" });
      const frame = view("TextInputLayout", "frame", { inject: `style="${style}"` }, [field]);
      return showView([frame]);
    };
    const outlined = inLayout("@style/Widget.MaterialComponents.TextInputLayout.OutlinedBox");
    const filled = inLayout("@style/Widget.MaterialComponents.TextInputLayout.FilledBox");

    expect(outlined.shapes).toMatchObject([{ kind: "text", x: 16, y: expect.closeTo(30, 2) }]);
    expect(outlined.width).toBe(16 + 30 + 16);
    expect(filled.shapes).toMatchObject([{ kind: "text", x: 16, y: expect.closeTo(37, 2) }]);
  });
});
