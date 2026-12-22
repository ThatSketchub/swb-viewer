import { describe, expect, it } from "vitest";

import { buildProject } from "../../../../test/support/build-project";
import {
  view,
  type SwbDescription,
  type ViewClass,
  type ViewDescription,
  type ViewProperties,
} from "../../../../test/support/build-swb";
import { pngFile } from "../../../../test/support/png";
import type { TextMeasurer } from "../../text/measure";
import { readExtraAttributes } from "../resources/attributes";
import { createPreviewContext } from "../resources/resources";
import type { Shape } from "../types";
import type { Limit } from "../widget";
import { listItemsOf, widgetFor } from "../widgets";

/** Every letter is half as wide as the text is high. */
const advance: TextMeasurer["advance"] = (text, { size }) => Array.from(text).length * size * 0.5;
const measurer: TextMeasurer = { advance, ink: advance };

const APP: SwbDescription = {
  info: {
    colors: { primary: 0xff00695c | 0, accent: 0xffff4081 | 0, controlNormal: 0xff57beee | 0 },
  },
  customViews: ["row"],
  layouts: { "row.xml": [view("TextView", "name")] },
  resources: {
    images: {
      "leaf.png": pngFile({
        width: 48,
        height: 48,
        pixels: new Uint8Array(48 * 48 * 4).fill(255),
      }),
    },
  },
};
const MATERIAL_2: SwbDescription = {
  ...APP,
  libraries: { compat: { enabled: true } },
  settings: { enable_bridgeless_themes: "true" },
};
const MATERIAL_3: SwbDescription = {
  ...APP,
  libraries: { compat: { enabled: true, configurations: { material3: true } } },
};

/** Measures and draws a view that is 300 wide and as high as it likes. */
function showView(description: ViewDescription, app = APP, height: Limit = FREE) {
  const project = buildProject({
    ...app,
    layouts: { ...app.layouts, "main.xml": [description] },
  });
  const node = project.layouts["main.xml"]!.views[0]!;
  const attributes = readExtraAttributes(node).all;
  const input = { view: node, attributes, context: createPreviewContext(project, measurer) };
  const widget = widgetFor(node)!;
  const size = widget.measure(input, { mode: "exactly", size: 300 }, height);
  const shapes = widget.draw(input, size.width, size.height);
  return { height: size.height, shapes, texts: textsIn(shapes), items: listItemsOf(input) };
}

const FREE: Limit = { mode: "atMost", size: 640 };

function show(className: ViewClass, properties: ViewProperties = {}, app = APP) {
  return showView(view(className, "it", properties), app);
}

function textsIn(shapes: Shape[]): string[] {
  return shapes.flatMap((shape) => (shape.kind === "text" ? [shape.text] : []));
}

describe("a list", () => {
  it("shows three rows with lines between them", () => {
    const { height, shapes, texts } = show("ListView", { dividerHeight: 1 });

    expect(height).toBe(3 * 48 + 2);
    expect(texts).toEqual(["Item 1", "Item 2", "Item 3"]);
    expect(shapes.filter(({ kind }) => kind === "rect")).toEqual([
      { kind: "rect", x: 0, y: 48, width: 300, height: 1, fill: "#0000001f" },
      { kind: "rect", x: 0, y: 97, width: 300, height: 1, fill: "#0000001f" },
    ]);
  });

  it("names the layout of its rows below each one", () => {
    const { height, texts, items } = show("ListView", { dividerHeight: 0, customView: "row" });

    expect(height).toBe(3 * 64);
    expect(texts.slice(0, 2)).toEqual(["Item 1", "row.xml"]);
    expect(items).toMatchObject({ layout: "row.xml", count: 3 });
  });

  it("only has the height of one row inside a view that scrolls", () => {
    const list = view("ListView", "it", { dividerHeight: 1 });

    expect(showView(list, APP, { mode: "unlimited" }).height).toBe(48);
  });

  it("can have a line in another color, or none", () => {
    const dividerWith = (inject: string) =>
      show("ListView", { dividerHeight: 2, inject }).items?.divider;

    expect(dividerWith('android:divider="#ff0000"')).toBe("#ff0000");
    expect(dividerWith('android:divider="@null"')).toBeNull();
  });
});

describe("a grid", () => {
  it("shows two rows with as many columns as the author asked for", () => {
    const inject = 'android:numColumns="4" android:verticalSpacing="10dp"';
    const { height, texts, items } = show("GridView", { inject });

    expect(items).toMatchObject({ count: 8, columns: 4, rowGap: 10, divider: null });
    expect(texts).toHaveLength(8);
    expect(height).toBe(48 + 10 + 48);
  });

  it("has three columns when the author did not say anything", () => {
    expect(show("GridView").items).toMatchObject({ count: 6, columns: 3 });
  });
});

describe("a recycler view", () => {
  it("shows a list, a grid or one row that people can move", () => {
    const itemsWith = (inject: string) => show("RecyclerView", { inject }).items;

    expect(itemsWith("")).toMatchObject({ count: 3, columns: 1, isHorizontal: false });
    expect(itemsWith('app:spanCount="2"')).toMatchObject({ count: 4, columns: 2 });
    expect(itemsWith('android:orientation="horizontal"')).toMatchObject({ isHorizontal: true });
  });

  it("is one item high when its items stand in one row", () => {
    const { height } = show("RecyclerView", { inject: 'android:orientation="horizontal"' });

    expect(height).toBe(48);
  });
});

describe("a spinner", () => {
  it("shows its first item and an arrow", () => {
    const { height, shapes, texts } = show("Spinner");

    expect(height).toBe(48);
    expect(texts).toEqual(["Item 1"]);
    expect(shapes[0]).toMatchObject({ kind: "path", x: 300 - 36, y: 12, fill: "#57beee" });
  });

  it("keeps the room beside its arrow when it is as wide as its item", () => {
    const widthWith = (inject: string) => {
      const project = buildProject({
        layouts: { "main.xml": [view("Spinner", "it", { inject })] },
      });
      const node = project.layouts["main.xml"]!.views[0]!;
      const attributes = readExtraAttributes(node).all;
      const input = { view: node, attributes, context: createPreviewContext(project, measurer) };
      return widgetFor(node)!.measure(input, FREE, FREE).width;
    };

    expect(widthWith('android:padding="8dp"')).toBe(widthWith(""));
    expect(widthWith('android:background="#00ff00"')).toBeLessThan(widthWith(""));
  });

  it("tells where the letters of its item stand, for the texts beside it", () => {
    const project = buildProject({ layouts: { "main.xml": [view("Spinner", "it")] } });
    const node = project.layouts["main.xml"]!.views[0]!;
    const context = createPreviewContext(project, measurer);
    const input = { view: node, attributes: new Map<string, string>(), context };
    const text = show("Spinner").shapes.find((shape) => shape.kind === "text")!;

    expect(widgetFor(node)!.baseline!(input, 300, 48)).toBe(text.y);
  });

  it("loses the arrow with an own background", () => {
    const { shapes } = show("Spinner", { inject: 'android:background="#00ff00"' });

    expect(shapes.map(({ kind }) => kind)).toEqual(["rect", "text"]);
  });
});

describe("a row of tabs", () => {
  const tabs = (inject = "", children: ViewDescription[] = []) =>
    view("LinearLayout", "it", { convert: "TabLayout", inject }, children);
  const tab = (inject: string) => view("TextView", "tab", { convert: "TabItem", inject });

  it("shows three sample tabs, and the first one is chosen", () => {
    const { height, shapes, texts } = showView(tabs());

    expect(height).toBe(48);
    expect(texts).toEqual(["TAB 1", "TAB 2", "TAB 3"]);
    expect(shapes[0]).toEqual({
      kind: "rect",
      x: 0,
      y: 46,
      width: 100,
      height: 2,
      fill: "#ff4081",
    });
  });

  it("shows the tabs from the layout", () => {
    const icon = 'android:icon="@drawable/leaf"';
    const { height, shapes, texts } = showView(
      tabs("", [tab('android:text="News"'), tab(`android:text="Map" ${icon}`)]),
    );

    expect(texts).toEqual(["NEWS", "MAP"]);
    // Tabs with an icon above the text are higher.
    expect(height).toBe(72);
    expect(shapes).toContainEqual(
      expect.objectContaining({ kind: "image", name: "leaf", x: 213, width: 24, height: 24 }),
    );
  });

  it("keeps its padding around the tabs, which are as wide as the whole row", () => {
    const { height, shapes } = showView(tabs('android:padding="8dp"'));

    expect(height).toBe(64);
    expect(shapes[0]).toMatchObject({ x: 8, y: 54, width: 100, height: 2 });
  });

  it("gives the icons the color of their text, except in a classic theme", () => {
    const icon = 'android:icon="@drawable/leaf"';
    const tintsWith = (inject: string, app?: SwbDescription) =>
      showView(tabs(inject, [tab(icon), tab(icon)]), app).shapes.flatMap((shape) =>
        shape.kind === "image" ? [shape.tint] : [],
      );

    expect(tintsWith("")).toEqual([undefined, undefined]);
    expect(tintsWith("", MATERIAL_2)).toEqual(["#00695c", "#00000099"]);
    expect(tintsWith("", MATERIAL_3)).toEqual(["#6750a4", "#49454f"]);
    expect(tintsWith('app:tabIconTint="#ff0000"', MATERIAL_3)).toEqual(["#ff0000", "#ff0000"]);
  });

  it("follows the attributes for its colors", () => {
    const inject = `app:tabTextColor="#111111" app:tabSelectedTextColor="#222222"
      app:tabIndicatorColor="#333333" app:tabIndicatorHeight="5dp"`;
    const { shapes } = showView(tabs(inject));

    expect(shapes).toMatchObject([
      { y: 43, height: 5, fill: "#333333" },
      { color: "#222222" },
      { color: "#111111" },
      { color: "#111111" },
    ]);
  });

  it("has a short round line below the text in Material 3", () => {
    const { shapes, texts } = showView(tabs(), MATERIAL_3);

    expect(texts).toEqual(["Tab 1", "Tab 2", "Tab 3"]);
    expect(shapes[2]).toMatchObject({ height: 3, radius: [3, 3, 0, 0], fill: "#6750a4" });
    expect((shapes[2] as { width: number }).width).toBeLessThan(50);
  });
});

describe("a bar at the bottom", () => {
  const bar = (inject = "") => view("TextView", "it", { convert: "BottomNavigationView", inject });
  const withMenu = (items: string): SwbDescription => ({
    ...APP,
    files: {
      "data/files/resource/menu/main.xml": `
        <menu xmlns:android="http://schemas.android.com/apk/res/android">${items}</menu>`,
    },
  });

  it("shows three sample entries, and the first one is chosen", () => {
    const { height, shapes, texts } = showView(bar());

    expect(height).toBe(56);
    expect(texts).toEqual(["Item 1", "Item 2", "Item 3"]);
    expect(shapes[0]).toMatchObject({ kind: "path", x: 38, y: 8, fill: "#00695c" });
    expect(shapes[1]).toMatchObject({ kind: "text", x: 50, size: 14, color: "#00695c" });
    expect(shapes[3]).toMatchObject({ kind: "text", x: 150, size: 12 });
  });

  it("reads the menu of the author", () => {
    const app = withMenu(`
      <item android:title="Home" android:icon="@drawable/leaf"/>
      <item android:title="Search"/>`);
    const { shapes, texts } = showView(bar('app:menu="@menu/main"'), app);

    expect(texts).toEqual(["Home", "Search"]);
    expect(shapes[0]).toMatchObject({ kind: "image", name: "leaf", x: 63, tint: "#00695c" });
  });

  it("only names the chosen entry when there are many", () => {
    const app = withMenu('<item android:title="One"/>'.repeat(4));

    expect(showView(bar('app:menu="@menu/main"'), app).texts).toEqual(["One"]);
    const always = 'app:menu="@menu/main" app:labelVisibilityMode="labeled"';
    expect(showView(bar(always), app).texts).toHaveLength(4);
  });

  it("keeps its padding free", () => {
    const { height, shapes } = showView(bar('android:padding="6dp"'));

    expect(height).toBe(56 + 12);
    expect(shapes[0]).toMatchObject({ kind: "path", x: 6 + 48 - 12, y: 6 + 8 });
  });

  it("is higher and marks the chosen entry in Material 3", () => {
    const { height, shapes } = showView(bar(), MATERIAL_3);

    expect(height).toBe(80);
    expect(shapes[1]).toMatchObject({ width: 64, height: 32, radius: 16, fill: "#e8def8" });
  });
});
