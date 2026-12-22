import { describe, expect, it } from "vitest";

import { buildProject } from "../../../../test/support/build-project";
import {
  Gravity,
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

/** A picture of 48 by 48 pixels, which an app shows with 24 by 24 dp. */
const LEAF = pngFile({ width: 48, height: 48, pixels: new Uint8Array(48 * 48 * 4).fill(255) });

const CLASSIC: SwbDescription = {
  info: { colors: { accent: 0xffff4081 | 0, controlNormal: 0xff57beee | 0 } },
  resources: { images: { "leaf.png": LEAF } },
};
const MATERIAL_3: SwbDescription = {
  ...CLASSIC,
  libraries: { compat: { enabled: true, configurations: { material3: true } } },
};

/** Measures and draws a view. It is as large as it likes, unless `height` says something else. */
function show(className: ViewClass, properties: ViewProperties, app = CLASSIC, height?: number) {
  const views = [view(className, "it", { text: "Wifi", ...properties })];
  const project = buildProject({ ...app, layouts: { "main.xml": views } });
  const node = project.layouts["main.xml"]!.views[0]!;
  const attributes = readExtraAttributes(node).all;
  const input = { view: node, attributes, context: createPreviewContext(project, measurer) };
  const widget = widgetFor(node)!;
  const free: Limit = { mode: "atMost", size: 360 };
  const size = widget.measure(input, free, height ? { mode: "exactly", size: height } : free);
  return { ...size, shapes: widget.draw(input, size.width, size.height) };
}

describe("a check box", () => {
  it("stands before its text", () => {
    const { width, height, shapes } = show("CheckBox", {});

    expect([width, height]).toEqual([32 + 24, 32]);
    expect(shapes).toMatchObject([
      { kind: "rect", x: 8, y: 8, width: 16, height: 16, stroke: "#57beee", strokeWidth: 2 },
      { kind: "text", text: "Wifi", x: 32 },
    ]);
  });

  it("is filled and has a tick when it is on", () => {
    const { shapes } = show("CheckBox", { checked: true });

    expect(shapes).toMatchObject([
      { kind: "rect", x: 7, y: 7, width: 18, height: 18, fill: "#ff4081" },
      { kind: "path", x: 7, y: 7 },
      { kind: "text" },
    ]);
  });

  it("stands in the middle of its height, or where the gravity says", () => {
    expect(show("CheckBox", {}, CLASSIC, 60).shapes[0]).toMatchObject({ y: 14 + 8 });
    expect(show("CheckBox", { gravity: Gravity.top }, CLASSIC, 60).shapes[0]).toMatchObject({
      y: 8,
    });
  });

  it("takes the room of a finger in Material 3", () => {
    const { height, shapes } = show("CheckBox", { checked: true }, MATERIAL_3);

    expect(height).toBe(48);
    expect(shapes[0]).toMatchObject({ y: 8 + 7, fill: "#6750a4" });
  });

  it("can have another mark, or none", () => {
    const own = show("CheckBox", { inject: 'android:button="@drawable/leaf"' });
    const none = show("CheckBox", { inject: 'android:button="@null"' });

    expect(own.width).toBe(24 + 24);
    expect(own.shapes[0]).toMatchObject({ kind: "image", name: "leaf", x: 0, y: 0 });
    expect(none.width).toBe(24);
    expect(none.shapes).toMatchObject([{ kind: "text", x: 0 }]);
  });
});

describe("a radio button", () => {
  it("is a ring, with a dot when it is on", () => {
    const ring = { x: 7, y: 7, width: 18, height: 18, radius: 9, strokeWidth: 2 };

    expect(show("RadioButton", {}).shapes).toMatchObject([
      { ...ring, stroke: "#57beee" },
      { kind: "text" },
    ]);
    expect(show("RadioButton", { checked: true }).shapes).toMatchObject([
      { ...ring, stroke: "#ff4081" },
      { x: 11, y: 11, width: 10, height: 10, radius: 5, fill: "#ff4081" },
      { kind: "text" },
    ]);
  });
});

describe("a switch", () => {
  it("stands behind its text", () => {
    const { width, height, shapes } = show("Switch", {});

    expect(width).toBeCloseTo(24 + 46.67, 2);
    expect(height).toBe(27);
    expect(shapes).toMatchObject([
      { x: expect.closeTo(24 + 11.33, 2), y: 6.5, height: 14, fill: "#0000004d" },
      { x: 24 + 13.5 - 10, y: 3.5, width: 20, height: 20, fill: "#f1f1f1" },
      { kind: "text", text: "Wifi", x: 0 },
    ]);
  });

  it("moves to the other side and has another color when it is on", () => {
    const { width, shapes } = show("Switch", { checked: true });

    expect(shapes).toMatchObject([
      { fill: "#ff40814d" },
      { x: expect.closeTo(width - 13.5 - 10, 2), fill: "#ff4081" },
      { kind: "text" },
    ]);
  });

  it("stays at the right side of a wide view", () => {
    const { shapes } = show("Switch", { inject: 'android:minWidth="200dp"' });

    expect(shapes[0]).toMatchObject({ x: expect.closeTo(200 - 46.67 + 11.33, 2) });
  });

  it("is as large as the pictures of the author", () => {
    const inject = 'android:thumb="@drawable/leaf" android:track="@drawable/leaf"';
    const { width, height } = show("Switch", { inject });

    // The track has room for the handle at both of its ends.
    expect([width, height]).toEqual([24 + 2 * 24, 24]);
  });

  it("reaches into the padding when it is higher than its text", () => {
    const { height, shapes } = show("Switch", { padding: 12 });

    expect(height).toBeCloseTo(12 + 16.33 + 12, 2);
    expect(shapes[0]).toMatchObject({ y: expect.closeTo(height / 2 - 7, 2), height: 14 });
  });

  it("keeps the look of Android in every theme, unlike the Material classes", () => {
    expect(show("Switch", {}, MATERIAL_3).height).toBe(27);

    const { width, height, shapes } = show("Switch", { convert: "MaterialSwitch", checked: true });
    expect([width, height]).toEqual([24 + 16 + 52, 48]);
    expect(shapes[0]).toMatchObject({ x: 40, y: 8, width: 52, height: 32, radius: 16 });
    expect(show("Switch", { convert: "SwitchMaterial" }).height).toBe(48);
  });

  it("can be drawn by the author", () => {
    const inject = 'android:thumb="@drawable/leaf" app:track="@drawable/leaf"';
    const { width, shapes } = show("Switch", { inject, checked: true });

    expect(width).toBe(24 + 2 * 24);
    expect(shapes).toMatchObject([
      { kind: "image", x: 24, width: 48 },
      { kind: "image", x: 48, width: 24 },
      { kind: "text" },
    ]);
  });
});
