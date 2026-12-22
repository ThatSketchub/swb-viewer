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

const measurer: TextMeasurer = { advance: () => 0, ink: () => 0 };

const picture = (width: number, height: number) =>
  pngFile({ width, height, pixels: new Uint8Array(width * height * 4).fill(255) });

/** An app shows a picture of 48 by 48 pixels with 24 by 24 dp. */
const APP: SwbDescription = {
  resources: { images: { "leaf.png": picture(48, 48), "wide.png": picture(96, 48) } },
  files: { "data/files/assets/wave.json": '{"v":"5.7.4","fr":30,"w": 200,"h": 100,"layers":[]}' },
};

type Side = number | "free";

/** Measures and draws a view. A `free` side is as long as the view likes, up to 360. */
function show(className: ViewClass, properties: ViewProperties, size: Side[] = ["free", "free"]) {
  const project = buildProject({
    ...APP,
    layouts: { "main.xml": [view(className, "it", properties)] },
  });
  const node = project.layouts["main.xml"]!.views[0]!;
  const attributes = readExtraAttributes(node).all;
  const input = { view: node, attributes, context: createPreviewContext(project, measurer) };
  const widget = widgetFor(node)!;
  const [width, height] = size.map((side): Limit =>
    side === "free" ? { mode: "atMost", size: 360 } : { mode: "exactly", size: side },
  );
  const wanted = widget.measure(input, width!, height!);
  const shapes = widget.draw(input, wanted.width, wanted.height);
  return { size: [wanted.width, wanted.height], shapes };
}

describe("an image view", () => {
  it("is as large as its picture", () => {
    expect(show("ImageView", { resName: "leaf", padding: 8 })).toEqual({
      size: [40, 40],
      shapes: [{ kind: "image", name: "leaf", x: 8, y: 8, width: 24, height: 24 }],
    });
  });

  it("has a gray robot for the picture that every new view has", () => {
    const { size, shapes } = show("ImageView", { resName: "default_image" });

    expect(size).toEqual([48, 48]);
    expect(shapes).toMatchObject([{ kind: "path", scale: 2, fill: "#757575" }]);
    const missing = show("ImageView", { resName: "missing" });
    expect(missing.shapes).toMatchObject([{ kind: "path", scale: 2, stroke: "#757575" }]);
  });

  it("is empty without a picture", () => {
    expect(show("ImageView", { resName: "" })).toEqual({ size: [0, 0], shapes: [] });
  });

  it("fits the picture into its room", () => {
    const placeWith = (scaleType: string) => {
      const { x, y, width, height } = show("ImageView", { resName: "leaf", scaleType }, [100, 60])
        .shapes[0] as { x: number; y: number; width: number; height: number };
      return [x, y, width, height];
    };

    expect(placeWith("CENTER")).toEqual([38, 18, 24, 24]);
    expect(placeWith("CENTER_INSIDE")).toEqual([38, 18, 24, 24]);
    expect(placeWith("CENTER_CROP")).toEqual([0, -20, 100, 100]);
    expect(placeWith("FIT_XY")).toEqual([0, 0, 100, 60]);
    expect(placeWith("FIT_START")).toEqual([0, 0, 60, 60]);
    expect(placeWith("FIT_CENTER")).toEqual([20, 0, 60, 60]);
    expect(placeWith("FIT_END")).toEqual([40, 0, 60, 60]);
  });

  it("cuts off what reaches over its edge", () => {
    const cropped = show("ImageView", { resName: "leaf", scaleType: "CENTER_CROP" }, [100, 60]);
    const whole = show("ImageView", { resName: "leaf" }, [100, 60]);

    expect(cropped.shapes[0]).toMatchObject({ clip: { x: 0, y: 0, width: 100, height: 60 } });
    expect(whole.shapes[0]).not.toHaveProperty("clip");
  });

  it("can follow the shape of its picture", () => {
    const wide = { resName: "wide", inject: 'android:adjustViewBounds="true"' };

    expect(show("ImageView", wide, [200, "free"]).size).toEqual([200, 100]);
    expect(show("ImageView", wide, ["free", 60]).size).toEqual([120, 60]);
    expect(show("ImageView", { resName: "wide" }, [200, "free"]).size).toEqual([200, 24]);
  });

  it("shows its picture in one color with a tint", () => {
    const { shapes } = show("ImageView", { resName: "leaf", inject: 'app:tint="#ff0000"' });

    expect(shapes[0]).toMatchObject({ kind: "image", tint: "#ff0000" });
  });

  it("stays square when its class says so", () => {
    const convert = "com.example.SquareImageView";

    expect(show("ImageView", { resName: "leaf", convert }, [120, "free"]).size).toEqual([120, 120]);
  });
});

describe("an image button", () => {
  it("has the shape of a button around its picture", () => {
    const { size, shapes } = show("ImageView", { resName: "leaf", convert: "ImageButton" });

    expect(size).toEqual([56, 56]);
    expect(shapes).toMatchObject([
      { kind: "rect", x: 4, y: 6, width: 48, height: 44, fill: "#d6d7d7" },
      { kind: "image", x: 16, y: 16, width: 24, height: 24 },
    ]);
  });

  it("only has its picture on an own background", () => {
    const { size, shapes } = show("ImageView", {
      resName: "leaf",
      convert: "ImageButton",
      inject: 'android:background="#00ff00"',
    });

    expect(size).toEqual([24, 24]);
    expect(shapes).toMatchObject([
      { kind: "rect", x: 0, y: 0, fill: "#00ff00" },
      { kind: "image" },
    ]);
  });
});

describe("a round picture", () => {
  it("fills a circle in the middle of the view", () => {
    const { shapes } = show("CircleImageView", { resName: "wide" }, [100, 60]);

    expect(shapes).toEqual([
      {
        kind: "image",
        name: "wide",
        x: -10,
        y: 0,
        width: 120,
        height: 60,
        clip: { x: 20, y: 0, width: 60, height: 60, radius: 30 },
      },
    ]);
  });

  it("has a border around the picture", () => {
    const inject = 'app:civ_border_width="3dp" app:civ_border_color="#008dcd"';
    const { shapes } = show("CircleImageView", { resName: "leaf", inject }, [60, 60]);

    expect(shapes).toMatchObject([
      { kind: "image", clip: { x: 3, y: 3, width: 54, height: 54, radius: 27 } },
      { x: 1.5, y: 1.5, width: 57, height: 57, radius: 28.5, stroke: "#008dcd", strokeWidth: 3 },
    ]);
  });

  it("fills its circle with the robot of a new view", () => {
    const { shapes } = show("CircleImageView", { resName: "default_image" }, [60, 60]);

    expect(shapes).toMatchObject([{ kind: "path", x: 0, y: 0, scale: 2.5, fill: "#757575" }]);
  });
});

describe("an animation", () => {
  const convert = "LottieAnimationView";

  it("is as large as its file says", () => {
    const { size } = show("ImageView", { convert, inject: 'app:lottie_fileName="wave.json"' });

    expect(size).toEqual([200, 100]);
  });

  it("has no size without its file", () => {
    const { size } = show("ImageView", { convert, inject: 'app:lottie_fileName="other.json"' });

    expect(size).toEqual([0, 0]);
  });
});
