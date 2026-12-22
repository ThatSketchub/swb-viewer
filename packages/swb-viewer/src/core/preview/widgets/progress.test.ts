import { describe, expect, it } from "vitest";

import { buildProject } from "../../../../test/support/build-project";
import {
  view,
  type SwbDescription,
  type ViewClass,
  type ViewProperties,
} from "../../../../test/support/build-swb";
import type { TextMeasurer } from "../../text/measure";
import { readExtraAttributes } from "../resources/attributes";
import { createPreviewContext } from "../resources/resources";
import type { Shape } from "../types";
import type { Limit } from "../widget";
import { widgetFor } from "../widgets";
import { portion } from "./progress";

const measurer: TextMeasurer = { advance: () => 0, ink: () => 0 };

const CLASSIC: SwbDescription = {
  info: {
    colors: { primary: 0xff00695c | 0, accent: 0xffff4081 | 0, controlNormal: 0xff57beee | 0 },
  },
  files: {
    "data/files/resource/drawable/bar.xml": `
      <layer-list xmlns:android="http://schemas.android.com/apk/res/android">
        <item android:id="@android:id/background">
          <shape><size android:height="30dp"/><solid android:color="#eeeeee"/></shape>
        </item>
        <item android:id="@android:id/secondaryProgress">
          <clip><shape><solid android:color="#0000ff"/></shape></clip>
        </item>
        <item android:id="@android:id/progress">
          <clip><shape><corners android:radius="4dp"/><solid android:color="#00ff00"/></shape></clip>
        </item>
      </layer-list>`,
    "data/files/resource/drawable/scaled.xml": `
      <scale xmlns:android="http://schemas.android.com/apk/res/android">
        <shape><corners android:radius="4dp"/><solid android:color="#00ff00"/></shape>
      </scale>`,
  },
};
const MATERIAL_3: SwbDescription = {
  ...CLASSIC,
  libraries: { compat: { enabled: true, configurations: { material3: true } } },
};

/** Measures and draws a view that is as large as it likes, or as wide as `width`. */
function show(className: ViewClass, properties: ViewProperties, width?: number, app = CLASSIC) {
  const project = buildProject({
    ...app,
    layouts: { "main.xml": [view(className, "it", properties)] },
  });
  const node = project.layouts["main.xml"]!.views[0]!;
  const attributes = readExtraAttributes(node).all;
  const input = { view: node, attributes, context: createPreviewContext(project, measurer) };
  const widget = widgetFor(node)!;
  const free: Limit = { mode: "atMost", size: 360 };
  const size = widget.measure(input, width ? { mode: "exactly", size: width } : free, free);
  return { size: [size.width, size.height], shapes: widget.draw(input, size.width, size.height) };
}

describe("portion", () => {
  it("is a number between 0 and 1", () => {
    expect(portion(30, 0, 100)).toBe(0.3);
    expect(portion(-5, 0, 100)).toBe(0);
    expect(portion(500, 0, 100)).toBe(1);
    expect(portion(0, 0, 0)).toBe(0);
    expect(portion(Number.NaN, 0, 100)).toBe(0);
  });
});

describe("a progress bar", () => {
  const HORIZONTAL = "?android:progressBarStyleHorizontal";

  it("is a turning ring in three sizes", () => {
    const sizeWith = (style: string) => show("ProgressBar", { inject: `style="${style}"` }).size;

    expect(show("ProgressBar", {}).size).toEqual([48, 48]);
    expect(sizeWith("?android:attr/progressBarStyleLarge")).toEqual([76, 76]);
    expect(sizeWith("?android:attr/progressBarStyleSmall")).toEqual([16, 16]);
  });

  it("draws the ring as an open line in the accent color", () => {
    const { shapes } = show("ProgressBar", {});

    expect(shapes).toMatchObject([
      { kind: "path", x: 24, y: 24, stroke: "#ff4081", strokeWidth: 4 },
    ]);
    expect(shapes[0]).not.toHaveProperty("fill");
  });

  it("shows how much is done on a line", () => {
    const properties = { progressStyle: HORIZONTAL, progress: 30, max: 100 };
    const { size, shapes } = show("ProgressBar", properties, 200);

    expect(size).toEqual([200, 16]);
    expect(shapes).toEqual([
      { kind: "rect", x: 0, y: 6, width: 200, height: 4, fill: "#57beee4d" },
      { kind: "rect", x: 0, y: 6, width: 60, height: 4, fill: "#ff4081" },
    ]);
  });

  it("shows a piece in the middle of the line while nobody knows how much is done", () => {
    const properties = { progressStyle: HORIZONTAL, indeterminate: "true" };
    const { shapes } = show("ProgressBar", properties, 200);

    expect(shapes[1]).toMatchObject({ x: 60, width: 80, fill: "#ff4081" });
  });

  it("can be drawn by the author", () => {
    const showWith = (attributes: string) =>
      show(
        "ProgressBar",
        { progressStyle: HORIZONTAL, progress: 50, max: 100, inject: attributes },
        200,
      );
    const cut = showWith(
      'android:progressDrawable="@drawable/bar" android:secondaryProgress="75" android:maxHeight="40dp"',
    );
    const scaled = showWith('android:progressDrawable="@drawable/scaled"');

    // The view is as high as the drawable, and a part that is cut off ends straight.
    expect(cut.size).toEqual([200, 30]);
    expect(cut.shapes).toMatchObject([
      { width: 200, height: 30, fill: "#eeeeee" },
      { width: 150, height: 30, fill: "#0000ff" },
      { width: 100, height: 30, fill: "#00ff00", radius: [4, 0, 0, 4] },
    ]);
    expect(scaled.shapes).toMatchObject([{ width: 100, fill: "#00ff00", radius: 4 }]);
  });
});

describe("a picture as the progress of a bar", () => {
  it.each(["", 'android:gravity="fill_horizontal|center_vertical"'])(
    "is cut off at the progress, also when it has a gravity: %s",
    (gravity) => {
      const app: SwbDescription = {
        files: {
          "data/files/resource/drawable/icon.xml": `
            <vector xmlns:android="http://schemas.android.com/apk/res/android"
              android:width="80dp" android:height="80dp"/>`,
          "data/files/resource/drawable/photo_bar.xml": `
            <layer-list xmlns:android="http://schemas.android.com/apk/res/android">
              <item android:id="@android:id/progress">
                <bitmap android:src="@drawable/icon" ${gravity}/>
              </item>
            </layer-list>`,
        },
      };
      const inject = `style="?android:attr/progressBarStyleHorizontal" android:progress="25"
        android:progressDrawable="@drawable/photo_bar"`;

      const [picture] = show("ProgressBar", { inject }, 100, app).shapes;
      expect(picture).toMatchObject({ kind: "image", clip: { x: 0, width: 25 } });
    },
  );
});

describe("an indicator of Material Components", () => {
  it("is a ring or a line", () => {
    const ring = show("ProgressBar", { convert: "CircularProgressIndicator", progress: 25 });
    const line = show("ProgressBar", { convert: "LinearProgressIndicator", progress: 25 }, 200);

    expect(ring.size).toEqual([48, 48]);
    expect(ring.shapes).toMatchObject([{ kind: "path", stroke: "#00695c", strokeWidth: 4 }]);
    expect(line.size).toEqual([200, 4]);
    expect(line.shapes).toMatchObject([
      { width: 200, fill: "#00695c3d" },
      { width: 50, fill: "#00695c" },
    ]);
  });

  it("follows the attributes for its size", () => {
    const inject = 'app:indicatorSize="80dp" app:trackThickness="10dp" app:trackColor="#eeeeee"';
    const properties = { convert: "CircularProgressIndicator", progress: 50, inject };
    const { size, shapes } = show("ProgressBar", properties);

    expect(size).toEqual([88, 88]);
    expect(shapes).toMatchObject([
      { kind: "rect", x: 9, width: 70, radius: 35, stroke: "#eeeeee", strokeWidth: 10 },
      { kind: "path", strokeWidth: 10 },
    ]);
  });
});

describe("a rating bar", () => {
  const starColors = (shapes: Shape[]) =>
    shapes.flatMap((shape) => (shape.kind === "path" ? [shape.fill] : []));
  const FULL = "#ff4081";
  const EMPTY = "#57beee42";

  it("has five stars, and as many full ones as the rating says", () => {
    const { size, shapes } = show("RatingBar", { inject: 'android:rating="3"' });

    expect(size).toEqual([240, 57]);
    expect(starColors(shapes)).toEqual([FULL, FULL, FULL, EMPTY, EMPTY]);
  });

  it("can have smaller stars, and another number of them", () => {
    const inject = 'android:numStars="3" style="?android:attr/ratingBarStyleSmall"';
    const { size, shapes } = show("RatingBar", { inject });

    expect(size).toEqual([48, 16]);
    expect(starColors(shapes)).toEqual([EMPTY, EMPTY, EMPTY]);
  });

  it("repeats its stars in a wide view, as Android does", () => {
    const { shapes } = show("RatingBar", { inject: 'android:rating="2.5"' }, 480);

    expect(starColors(shapes)).toEqual([
      ...Array<string>(5).fill(FULL),
      ...Array<string>(5).fill(EMPTY),
    ]);
  });
});

describe("a seek bar", () => {
  it("has a handle where the value is", () => {
    const { size, shapes } = show("SeekBar", { progress: 25, max: 100 }, 232);

    expect(size).toEqual([232, 18]);
    expect(shapes).toEqual([
      { kind: "rect", x: 16, y: 8, width: 200, height: 2, fill: "#57beee42" },
      { kind: "rect", x: 16, y: 8, width: 50, height: 2, fill: "#ff4081" },
      { kind: "rect", x: 60, y: 3, width: 12, height: 12, radius: 6, fill: "#ff4081" },
    ]);
  });

  it("has no handle when the author takes it away", () => {
    const properties = { progress: 25, max: 100, inject: 'android:thumb="@null"' };

    expect(show("SeekBar", properties, 232).shapes).toHaveLength(2);
  });
});

describe("a seek bar with a line of the author", () => {
  it("is as high as the line, which only android:maxHeight can limit", () => {
    const inject = 'android:progressDrawable="@drawable/bar"';
    const free = show("SeekBar", { progress: 50, max: 100, inject }, 232);
    const limited = show(
      "SeekBar",
      { progress: 50, max: 100, inject: `${inject} android:maxHeight="6dp"` },
      232,
    );

    expect(free.size).toEqual([232, 30]);
    expect(free.shapes[0]).toMatchObject({ x: 16, y: 0, width: 200, height: 30 });
    expect(limited.size).toEqual([232, 18]);
    expect(limited.shapes[0]).toMatchObject({ y: 6, height: 6 });
  });
});

describe("a line without a height", () => {
  it("is thinner than its handle", () => {
    const inject = 'android:progressDrawable="@drawable/scaled" android:thumb="@drawable/bar"';
    const { size, shapes } = show("SeekBar", { progress: 50, max: 100, inject }, 232);

    expect(size).toEqual([232, 30]);
    expect(shapes[0]).toMatchObject({ y: 7, height: 16, width: 100 });
  });
});

describe("a slider", () => {
  const inject = 'android:valueFrom="0" android:valueTo="10" android:value="5"';

  it("has a round handle on a thin line in Material 2", () => {
    const { size, shapes } = show("SeekBar", { convert: "Slider", inject }, 232);

    expect(size).toEqual([232, 48]);
    expect(shapes).toMatchObject([
      { x: 16, y: 22, width: 200, height: 4 },
      { x: 16, y: 22, width: 100, height: 4, fill: "#00695c" },
      { x: 106, y: 14, width: 20, height: 20, radius: 10, fill: "#00695c" },
    ]);
  });

  it("only gets higher when its padding leaves too little room for the handle", () => {
    const heightWith = (padding: string, app = CLASSIC) =>
      show("SeekBar", { convert: "Slider", inject: `android:padding="${padding}"` }, 232, app)
        .size[1];

    expect(heightWith("8dp")).toBe(48);
    expect(heightWith("20dp")).toBe(60);
    expect(heightWith("1dp", MATERIAL_3)).toBe(48);
    expect(heightWith("8dp", MATERIAL_3)).toBe(60);
  });

  it("has a narrow handle between two thick lines in Material 3", () => {
    const { shapes } = show("SeekBar", { convert: "Slider", inject }, 232, MATERIAL_3);

    expect(shapes).toMatchObject([
      { x: 16, y: 16, width: 92, height: 16, fill: "#6750a4" },
      { x: 124, y: 16, width: 92, height: 16, fill: "#e8def8" },
      { x: 114, y: 2, width: 4, height: 44, fill: "#6750a4" },
    ]);
  });
});
