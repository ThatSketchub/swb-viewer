import { describe, expect, it } from "vitest";

import { buildProject } from "../../../../test/support/build-project";
import {
  view,
  type SwbDescription,
  type ViewClass,
  type ViewProperties,
} from "../../../../test/support/build-swb";
import { pngFile } from "../../../../test/support/png";
import type { TextMeasurer } from "../../text/measure";
import { readExtraAttributes } from "../resources/attributes";
import { createPreviewContext } from "../resources/resources";
import type { Limit } from "../widget";
import { widgetFor } from "../widgets";

/** Every letter is half as wide as the text is high. */
const advance: TextMeasurer["advance"] = (text, { size }) => Array.from(text).length * size * 0.5;
const measurer: TextMeasurer = { advance, ink: advance };

/** Measures and draws a view that may be as large as it likes. */
function show(className: ViewClass, properties: ViewProperties, app: SwbDescription = {}) {
  const views = [view(className, "it", { text: "Go", ...properties })];
  const project = buildProject({ ...app, layouts: { "main.xml": views } });
  const node = project.layouts["main.xml"]!.views[0]!;
  const attributes = readExtraAttributes(node).all;
  const input = { view: node, attributes, context: createPreviewContext(project, measurer) };
  const widget = widgetFor(node)!;
  const limit: Limit = { mode: "atMost", size: 360 };
  const { width, height } = widget.measure(input, limit, limit);
  return { size: [width, height], shapes: widget.draw(input, width, height) };
}

const COLORS: SwbDescription["info"] = {
  colors: { primary: 0xff00695c | 0, accent: 0xffff4081 | 0, controlNormal: 0xff57beee | 0 },
};
/** A picture of 48 by 48 pixels, which an app shows with 24 by 24 dp. */
const LEAF = pngFile({ width: 48, height: 48, pixels: new Uint8Array(48 * 48 * 4).fill(255) });

const CLASSIC: SwbDescription = { info: COLORS, resources: { images: { "leaf.png": LEAF } } };
const MATERIAL_2: SwbDescription = { ...CLASSIC, settings: { enable_bridgeless_themes: "true" } };
const MATERIAL_3: SwbDescription = {
  ...CLASSIC,
  libraries: { compat: { enabled: true, configurations: { material3: true } } },
};

const RED = 0xffd32f2f | 0;

describe("a button", () => {
  it("is a gray rectangle with free room around it", () => {
    const { size, shapes } = show("Button", {}, CLASSIC);

    expect(size).toEqual([88, 48]);
    expect(shapes).toEqual([
      {
        kind: "rect",
        x: 4,
        y: 6,
        width: 80,
        height: 36,
        radius: 2,
        fill: "#d6d7d7",
        elevation: 2,
      },
      expect.objectContaining({ kind: "text", text: "GO", x: 44, align: "center", weight: 500 }),
    ]);
  });

  it("grows with its text", () => {
    expect(show("Button", { text: "x".repeat(20) }).size).toEqual([12 + 120 + 12, 48]);
  });

  it("becomes a flat rectangle with an own color", () => {
    const { size, shapes } = show("Button", { text: "x".repeat(20), backgroundColor: RED });

    expect(size).toEqual([120, 48]);
    expect(shapes[0]).toEqual({
      kind: "rect",
      x: 0,
      y: 0,
      width: 120,
      height: 48,
      fill: "#d32f2f",
      elevation: 2,
    });
  });

  it("takes on the color of a tint", () => {
    const { shapes } = show("Button", { inject: 'android:backgroundTint="#00ff00"' });

    expect(shapes[0]).toMatchObject({ x: 4, fill: "#00ff00" });
  });

  it("is pale and flat when it is switched off", () => {
    const { shapes } = show("Button", { enabled: false });

    expect(shapes[0]).toMatchObject({ fill: "#d6d7d742", elevation: 0 });
  });

  it("is a Material button in the newer themes", () => {
    expect(show("Button", {}, MATERIAL_2)).toMatchObject({
      size: [88, 48],
      shapes: [
        { x: 0, y: 6, width: 88, height: 36, radius: 4, fill: "#00695c", elevation: 2 },
        { text: "GO" },
      ],
    });
    expect(show("Button", {}, MATERIAL_3)).toMatchObject({
      size: [88, 48],
      shapes: [{ x: 0, y: 4, width: 88, height: 40, radius: 20, fill: "#6750a4" }, { text: "Go" }],
    });
  });
});

describe("a toggle button", () => {
  const inject = 'android:textOff="Quiet" android:textOn="Loud"';

  it("says whether it is on, and not its text", () => {
    const labelWith = (properties: ViewProperties) =>
      show("Button", { convert: "ToggleButton", ...properties }).shapes[2];

    expect(labelWith({})).toMatchObject({ text: "OFF" });
    expect(labelWith({ checked: true })).toMatchObject({ text: "ON" });
    expect(labelWith({ inject })).toMatchObject({ text: "QUIET" });
    expect(labelWith({ inject, checked: true })).toMatchObject({ text: "LOUD" });
  });

  it("has a line that lights up", () => {
    const lineWith = (checked: boolean) =>
      show("Button", { convert: "ToggleButton", checked }, CLASSIC).shapes[1];

    expect(lineWith(false)).toMatchObject({ x: 4, y: 40, width: 80, height: 2, fill: "#57beee" });
    expect(lineWith(true)).toMatchObject({ fill: "#ff4081" });
  });
});

describe("a Material button", () => {
  const showMaterial = (inject = "", properties: ViewProperties = {}) =>
    show("MaterialButton", { inject, ...properties }, CLASSIC);

  it("has the primary color and wide letters", () => {
    const { size, shapes } = showMaterial();

    expect(size).toEqual([88, 48]);
    expect(shapes).toMatchObject([
      { x: 0, y: 6, width: 88, height: 36, radius: 4, fill: "#00695c", elevation: 2 },
      { text: "GO", letterSpacing: 0.089 * 12 },
    ]);
  });

  it("adds the room around it to the padding from the author", () => {
    const { size } = showMaterial("", { padding: 20 });

    // 20 above and below, 6 on both sides for the free room, and the text.
    expect(size[1]).toBeCloseTo(20 + 6 + 16.33 + 6 + 20, 2);
  });

  it("turns its background color into a tint", () => {
    const { shapes } = showMaterial("", { backgroundColor: RED });

    expect(shapes[0]).toMatchObject({ y: 6, height: 36, radius: 4, fill: "#d32f2f" });
  });

  it("follows the attributes for its shape", () => {
    const { shapes } = showMaterial(
      'app:cornerRadius="12dp" app:strokeWidth="2dp" app:strokeColor="#ff0000"',
    );

    expect(shapes).toMatchObject([
      { radius: 12 },
      { x: 1, y: 7, width: 86, height: 34, radius: 11, stroke: "#ff0000", strokeWidth: 2 },
      { text: "GO" },
    ]);
  });

  it("knows the styles without a filled shape", () => {
    const outlined = showMaterial('style="@style/Widget.MaterialComponents.Button.OutlinedButton"');
    const text = showMaterial('style="@style/Widget.MaterialComponents.Button.TextButton"');

    expect(outlined.shapes).toHaveLength(3);
    expect(outlined.shapes[1]).toMatchObject({ stroke: "#0000001f", strokeWidth: 1 });
    expect(text.shapes).toHaveLength(2);
    expect(text.shapes[0]).toMatchObject({ fill: "#00000000" });
    expect(text.shapes[0]).not.toHaveProperty("elevation");
  });

  it("looks like Material 3 when its style says so", () => {
    const { size, shapes } = showMaterial('style="@style/Widget.Material3.Button.TonalButton"');

    expect(size).toEqual([88, 48]);
    expect(shapes).toMatchObject([
      { y: 4, height: 40, radius: 20, fill: "#e8def8" },
      { text: "Go" },
    ]);
  });

  it("shows its icon in the color of the text", () => {
    const text = "x".repeat(20);
    const { size, shapes } = showMaterial('app:icon="@drawable/leaf"', { text });
    const letterSpacing = 20 * 0.089 * 12;

    expect(size[0]).toBeCloseTo(16 + 24 + 8 + 120 + letterSpacing + 16, 0);
    expect(shapes[1]).toMatchObject({
      kind: "image",
      name: "leaf",
      x: 16,
      y: 12,
      width: 24,
      height: 24,
      tint: "#000000",
    });
  });

  it("can be nothing but an icon", () => {
    const inject = 'style="@style/Widget.Material3.Button.IconButton" app:icon="@drawable/leaf"';
    const { size, shapes } = showMaterial(inject, { text: "" });

    expect(size).toEqual([48, 48]);
    expect(shapes[1]).toMatchObject({ kind: "image", x: 14, y: 14, width: 20, height: 20 });
  });
});

describe("a floating button", () => {
  it("is a circle with the accent color, and leaves its icon alone", () => {
    const { size, shapes } = show("FloatingActionButton", { resName: "leaf" }, CLASSIC);

    expect(size).toEqual([56, 56]);
    expect(shapes).toEqual([
      {
        kind: "rect",
        x: 0,
        y: 0,
        width: 56,
        height: 56,
        radius: 28,
        fill: "#ff4081",
        elevation: 6,
      },
      { kind: "image", name: "leaf", x: 16, y: 16, width: 24, height: 24 },
    ]);
  });

  it("can be small and have another color", () => {
    const inject = 'app:fabSize="mini" app:backgroundTint="#00ff00" app:tint="#0000ff"';
    const { size, shapes } = show("FloatingActionButton", { resName: "leaf", inject }, CLASSIC);

    expect(size).toEqual([40, 40]);
    expect(shapes).toMatchObject([
      { radius: 20, fill: "#00ff00" },
      { x: 8, tint: "#0000ff" },
    ]);
  });

  it("has less round corners in Material 3", () => {
    const { shapes } = show("FloatingActionButton", { resName: "leaf" }, MATERIAL_3);

    expect(shapes).toMatchObject([{ radius: 16, fill: "#eaddff" }, { tint: "#21005d" }]);
  });

  it("can have a text", () => {
    const convert = "com.google.android.material.floatingactionbutton.ExtendedFloatingActionButton";
    const { size, shapes } = show("Button", { convert }, CLASSIC);

    expect(size).toEqual([120, 48]);
    expect(shapes).toMatchObject([{ width: 120, radius: 24, elevation: 6 }, { text: "GO" }]);
  });
});

describe("a chip", () => {
  const showChip = (inject: string, app = CLASSIC) =>
    show("TextView", { text: "Tag", convert: "Chip", inject }, app);
  const styled = (name: string) => `style="@style/Widget.MaterialComponents.Chip.${name}"`;

  it("is a small shape in the room of a finger", () => {
    const { size, shapes } = showChip('android:letterSpacing="0"');

    expect(size).toEqual([12 + 18 + 12, 48]);
    expect(shapes).toMatchObject([
      { x: 0, y: 8, height: 32, radius: 16, fill: "#0000001a" },
      { text: "Tag", x: 12 },
    ]);
  });

  it("has a cross when people can remove it", () => {
    const { size, shapes } = showChip('app:closeIconVisible="true" android:letterSpacing="0"');

    expect(size).toEqual([42 + 22, 48]);
    expect(shapes[1]).toMatchObject({ kind: "path", y: 15, stroke: "#000000" });
  });

  it("shows which one of several is chosen", () => {
    const { shapes } = showChip(`${styled("Choice")} android:checked="true"`);

    expect(shapes[0]).toMatchObject({ fill: "#00695c3d" });
    expect(showChip(styled("Choice")).shapes[0]).toMatchObject({ fill: "#0000001a" });
  });

  it("has an outline in Material 3", () => {
    const { shapes } = showChip("", MATERIAL_3);

    expect(shapes).toMatchObject([
      { y: 8, height: 32, radius: 8 },
      { stroke: "#79747e", strokeWidth: 1 },
      { text: "Tag" },
    ]);
  });
});

describe("a button from another library", () => {
  it("asks people to sign in", () => {
    const signIn = (inject: string) => show("Button", { convert: "SignInButton", inject });

    expect(signIn("").shapes[2]).toMatchObject({ text: "Sign in" });
    expect(signIn('app:buttonSize="wide"').shapes[2]).toMatchObject({
      text: "Sign in with Google",
    });
    expect(signIn('app:buttonSize="icon_only"').size).toEqual([48, 48]);
  });

  it("keeps its own letters, and puts the padding of the author around the whole button", () => {
    const inject = 'android:textSize="18sp"';
    const { size, shapes } = show("Button", { convert: "SignInButton", padding: 8, inject });

    expect(size[1]).toBe(8 + 48 + 8);
    expect(shapes[0]).toMatchObject({ x: 12, y: 12, height: 40 });
    expect(shapes[2]).toMatchObject({ text: "Sign in", size: 14 });
  });

  it("reads the attributes of a themed toggle button", () => {
    const inject = 'app:toggle_text="Mo" app:toggle_backgroundColor="#00ff00"';
    const { size, shapes } = show("Button", { convert: "ThemedButton", inject });

    expect(size).toEqual([16 + 15 + 16, 42]);
    expect(shapes).toMatchObject([
      { fill: "#00ff00", radius: 21 },
      { text: "Mo", size: 15 },
    ]);
  });
});
