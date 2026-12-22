import { describe, expect, it } from "vitest";

import { buildProject } from "../../../../test/support/build-project";
import { view, type ViewProperties } from "../../../../test/support/build-swb";
import type { TextMeasurer } from "../../text/measure";
import { readExtraAttributes } from "../resources/attributes";
import { createPreviewContext } from "../resources/resources";
import type { Shape } from "../types";
import type { Limit } from "../widget";
import { widgetFor } from "../widgets";

/** Every letter is half as wide as the text is high. */
const advance: TextMeasurer["advance"] = (text, { size }) => Array.from(text).length * size * 0.5;
const measurer: TextMeasurer = { advance, ink: advance };

type Side = number | "free";

/** Measures and draws a view. A `free` side is as long as the view likes, up to 360 by 640. */
function show(convert: string, properties: ViewProperties = {}, size: Side[] = ["free", "free"]) {
  const project = buildProject({
    layouts: { "main.xml": [view("WebView", "it", { convert, ...properties })] },
  });
  const node = project.layouts["main.xml"]!.views[0]!;
  const attributes = readExtraAttributes(node).all;
  const input = { view: node, attributes, context: createPreviewContext(project, measurer) };
  const widget = widgetFor(node)!;
  const [width, height] = size.map((side, index): Limit => {
    const largest = index === 0 ? 360 : 640;
    return side === "free" ? { mode: "atMost", size: largest } : { mode: "exactly", size: side };
  });
  const wanted = widget.measure(input, width!, height!);
  const shapes = widget.draw(input, wanted.width, wanted.height);
  return { size: [wanted.width, wanted.height], shapes, texts: textsIn(shapes) };
}

function textsIn(shapes: Shape[]): string[] {
  return shapes.flatMap((shape) => (shape.kind === "text" ? [shape.text] : []));
}

describe("a view with content that only a running app has", () => {
  it("is a neutral box with an icon and its name", () => {
    const { size, shapes } = show("com.google.android.gms.maps.MapView", {}, [300, 200]);

    expect(size).toEqual([300, 200]);
    expect(shapes).toMatchObject([
      { kind: "rect", x: 0, y: 0, width: 300, height: 200 },
      { kind: "rect", strokeWidth: 1 },
      { kind: "path", x: 134 },
      { kind: "text", text: "MapView", x: 150, align: "center" },
    ]);
  });

  it("takes all the room that it is offered", () => {
    for (const name of ["WebView", "MapView", "VideoView", "ViewPager"]) {
      expect(show(name).size, name).toEqual([360, 640]);
    }
  });

  it("has no name when there is no room for it", () => {
    expect(show("WebView", {}, [30, 200]).texts).toEqual([]);
    expect(show("WebView", {}, [200, 30]).texts).toEqual([]);
    expect(show("WebView", {}, [0, 0]).shapes).toEqual([]);
  });

  it("keeps the background of the author", () => {
    const { shapes } = show("WebView", { inject: 'android:background="#00ff00"' }, [100, 100]);

    expect(shapes[0]).toMatchObject({ kind: "rect", width: 100, fill: "#00ff00" });
    expect(shapes[1]).not.toHaveProperty("fill");
  });

  it("knows the sizes of advertisements", () => {
    const sizeOf = (adSize: string) => show("AdView", { adSize }).size;

    expect(sizeOf("BANNER")).toEqual([320, 50]);
    expect(sizeOf("MEDIUM_RECTANGLE")).toEqual([300, 250]);
    expect(sizeOf("SMART_BANNER")).toEqual([360, 50]);
    expect(show("AdView", { inject: 'app:adSize="LARGE_BANNER"' }).size).toEqual([320, 100]);
  });

  it("gives a player for videos from the web the shape of a wide screen", () => {
    expect(show("YoutubePlayerView", {}, [320, "free"]).size).toEqual([320, 180]);
  });

  it("shows the name of the class that the author chose", () => {
    const { size, texts } = show("com.example.Sparkles");

    // Nobody knows this class, so the type of the view decides how large it is.
    expect(size).toEqual([360, 640]);
    expect(texts).toEqual(["Sparkles"]);
  });
});

describe("a plain view", () => {
  it("only shows its background", () => {
    const { size, shapes } = show("View", { inject: 'android:background="#00ff00"' }, [200, 1]);

    expect(size).toEqual([200, 1]);
    expect(shapes).toEqual([{ kind: "rect", x: 0, y: 0, width: 200, height: 1, fill: "#00ff00" }]);
  });

  it("shows nothing when it only keeps some room free", () => {
    expect(show("Space", {}, [20, 30])).toMatchObject({ size: [20, 30], shapes: [] });
    expect(show("Space").size).toEqual([0, 0]);
  });
});

describe("a search field", () => {
  it("is only an icon until somebody opens it", () => {
    const { size, shapes } = show("SearchView");

    expect(size).toEqual([48, 48]);
    expect(shapes).toMatchObject([{ kind: "path", x: 12, y: 12 }]);
  });

  it("can be open from the start", () => {
    const inject = 'app:iconifiedByDefault="false" app:queryHint="Search"';
    const { size, texts } = show("SearchView", { inject });

    expect(size).toEqual([320, 48]);
    expect(texts).toEqual(["Search"]);
  });
});

describe("a view from a small library", () => {
  it("shows the dots of an unlock pattern", () => {
    const { shapes } = show("PatternLockView", { inject: 'app:dotCount="4"' }, [120, 120]);

    expect(shapes).toHaveLength(16);
    expect(shapes[0]).toMatchObject({ x: 10, y: 10, width: 10, radius: 5, fill: "#ffffff" });
  });

  it("shows the letters from A to Z at the side", () => {
    const { texts } = show("WaveSideBar", {}, [60, 600]);

    expect(texts.join("")).toBe("ABCDEFGHIJKLMNOPQRSTUVWXYZ");
  });

  it("shows fields for a code", () => {
    const { size, shapes } = show("OTPView");

    expect(size).toEqual([276, 51]);
    expect(shapes).toHaveLength(6 * 2);
  });

  it("shows a small red badge", () => {
    const { size, shapes } = show("BadgeView");

    expect(size).toEqual([20, 20]);
    expect(shapes).toMatchObject([{ radius: 10, fill: "#f44336" }, { text: "1" }]);
  });
});
