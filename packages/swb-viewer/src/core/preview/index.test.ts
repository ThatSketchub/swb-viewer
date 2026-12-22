import { describe, expect, it } from "vitest";
import { buildProject } from "../../../test/support/build-project";
import {
  MATCH_PARENT,
  onCreate,
  otherBlock,
  block,
  variable,
  view,
  type BlockDescription,
  type ScreenDescription,
  type SwbDescription,
  type ViewDescription,
} from "../../../test/support/build-swb";
import type { TextMeasurer } from "../text/measure";
import {
  findImage,
  previewScreen,
  resolveColor,
  type PreviewBox,
  type PreviewOptions,
  type ScreenPreview,
} from "./index";

const measurer: TextMeasurer = {
  advance: (text, style) => Array.from(text).length * style.size * 0.5,
  ink: (text, style) => Array.from(text).length * style.size * 0.5,
};

const COLORS = { primary: 0x111111, primaryDark: 0x222222, accent: 0xff5722 };
const PLAIN = { compat: { enabled: false } } as const;
const MATERIAL_3 = { compat: { enabled: true, configurations: { material3: true } } } as const;

/** One view that fills the room which the bars leave. */
const CONTENT = [view("LinearLayout", "content", { width: MATCH_PARENT, height: MATCH_PARENT })];

interface Setup extends SwbDescription {
  screen?: Partial<ScreenDescription>;
  views?: ViewDescription[];
  layoutName?: string;
  options?: Partial<PreviewOptions>;
}

function preview({ screen, views, layoutName, options, ...description }: Setup): ScreenPreview {
  const project = buildProject({
    screens: [{ name: "main", ...screen }],
    ...description,
    info: { appName: "Garden", colors: COLORS, ...description.info },
    layouts: { "main.xml": views ?? CONTENT, ...description.layouts },
  });
  return previewScreen(project, layoutName ?? "main.xml", { measurer, ...options });
}

/** Every box by its key, with its place on the screen. */
function boxesOf({ root }: ScreenPreview): Map<string, PreviewBox> {
  const boxes = new Map<string, PreviewBox>();
  const visit = (box: PreviewBox, x: number, y: number) => {
    boxes.set(box.key, { ...box, x: x + box.x, y: y + box.y });
    for (const child of box.children) visit(child, x + box.x, y + box.y);
  };
  visit(root, 0, 0);
  return boxes;
}

const placeOf = (setup: Setup, key: string) => {
  const box = boxesOf(preview(setup)).get(key);
  return box && [box.x, box.y, box.width, box.height];
};
const shapesOf = (setup: Setup, key: string) => boxesOf(preview(setup)).get(key)?.shapes;
const textsOf = (setup: Setup, key: string) =>
  shapesOf(setup, key)?.flatMap((shape) => (shape.kind === "text" ? [shape.text] : []));

/** A screen whose layout begins with a bar that gets lower while somebody scrolls. */
const withFoldingBar = (inject = ""): Setup => ({
  screen: { toolbar: true },
  views: [
    view(
      "LinearLayout",
      "folding",
      {
        convert: "com.google.android.material.appbar.CollapsingToolbarLayout",
        width: MATCH_PARENT,
        height: 150,
        inject,
      },
      [view("LinearLayout", "picture", { width: MATCH_PARENT, height: MATCH_PARENT })],
    ),
    ...CONTENT,
  ],
});

/** Lets the main screen run these blocks when it opens. */
const running = (...blocks: BlockDescription[]) => ({
  logic: { "MainActivity.java": { scripts: [onCreate(blocks)] } },
});
const source = (code: string) =>
  running(otherBlock({ opCode: "addSourceDirectly", type: " ", spec: "%s.inputOnly" }, code));

describe("a screen", () => {
  it("fills the phone, below the status bar", () => {
    const result = preview({});

    expect(result).toMatchObject({ width: 360, height: 740, notes: [] });
    expect(placeOf({}, "status-bar")).toEqual([0, 0, 360, 24]);
    expect(placeOf({}, "content")).toEqual([0, 24, 360, 716]);
    expect(shapesOf({}, "status-bar")![0]).toMatchObject({ kind: "rect", fill: "#222222" });
    expect(textsOf({}, "status-bar")).toEqual(["12:00"]);
  });

  it("has every key only once, and one box for each view", () => {
    const { root } = preview({ screen: { toolbar: true, fab: true } });
    const keys = [...boxesOf({ width: 0, height: 0, root, notes: [] }).keys()];

    expect(keys).toEqual([
      "screen",
      "status-bar",
      "coordinator",
      "root",
      "content",
      "app-bar",
      "toolbar",
      "_fab",
    ]);
  });

  it("shows the name of the app in its toolbar", () => {
    const setup = { screen: { toolbar: true } };

    expect(placeOf(setup, "toolbar")).toEqual([0, 24, 360, 56]);
    expect(placeOf(setup, "content")).toEqual([0, 80, 360, 660]);
    expect(textsOf(setup, "toolbar")).toEqual(["Garden"]);
    expect(shapesOf(setup, "toolbar")).toEqual([
      { kind: "rect", x: 0, y: 0, width: 360, height: 56, fill: "#111111" },
      expect.objectContaining({ kind: "path", stroke: "#ffffff" }),
      expect.objectContaining({ kind: "text", x: 72, size: 20, weight: 500, color: "#ffffff" }),
    ]);
  });

  it.each([
    ["a block", running(block("setTitle", "Plants"))],
    ["source code", source('getSupportActionBar().setTitle( "Plants" );')],
  ])("shows the title that %s sets", (_, logic) => {
    expect(textsOf({ screen: { toolbar: true }, ...logic }, "toolbar")).toEqual(["Plants"]);
  });

  it("keeps the name of the app when nobody can know the title", () => {
    const logic = running(block("setTitle", variable("name", "text")));

    expect(textsOf({ screen: { toolbar: true }, ...logic }, "toolbar")).toEqual(["Garden"]);
  });

  it("does what the code says about the bars", () => {
    const code = `
      getSupportActionBar().setDisplayHomeAsUpEnabled(false);
      getWindow().setStatusBarColor(Color.parseColor("#FF336699"));`;
    const setup = { screen: { toolbar: true }, ...source(code) };

    expect(shapesOf(setup, "status-bar")![0]).toMatchObject({ fill: "#336699" });
    expect(shapesOf(setup, "toolbar")!.map(({ kind }) => kind)).toEqual(["rect", "text"]);
    expect(shapesOf(setup, "toolbar")![1]).toMatchObject({ x: 16 });
  });

  it("has no toolbar when the code hides it", () => {
    const setup = { screen: { toolbar: true }, ...source("getSupportActionBar().hide();") };

    expect(placeOf(setup, "toolbar")).toBeUndefined();
    expect(placeOf(setup, "content")).toEqual([0, 24, 360, 716]);
  });

  it("draws dark signs on a light status bar", () => {
    const setup = source("getWindow().setStatusBarColor(0xFFFFFFFF);");

    expect(shapesOf(setup, "status-bar")).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "rect", fill: "#ffffff" }),
        expect.objectContaining({ kind: "text", color: "#000000b3" }),
      ]),
    );
  });

  it("puts a collapsing toolbar of the layout around the toolbar of the screen", () => {
    const setup = withFoldingBar();

    expect(placeOf(setup, "folding")).toEqual([0, 24, 360, 150]);
    expect(placeOf(setup, "picture")).toEqual([0, 24, 360, 150]);
    expect(placeOf(setup, "toolbar")).toEqual([0, 24, 360, 56]);
    expect(placeOf(setup, "content")).toEqual([0, 174, 360, 566]);
  });

  it("keeps a collapsing toolbar at the top when the code hides the toolbar in it", () => {
    const setup = { ...withFoldingBar(), ...source("getSupportActionBar().hide();") };

    expect(placeOf(setup, "folding")).toEqual([0, 24, 360, 150]);
    expect(placeOf(setup, "toolbar")).toBeUndefined();
    expect(placeOf(setup, "large-title")).toBeUndefined();
    expect(placeOf(setup, "content")).toEqual([0, 174, 360, 566]);
  });

  it("writes the title large into the corner of a collapsing toolbar", () => {
    const setup = withFoldingBar();

    expect(textsOf(setup, "toolbar")).toEqual([]);
    expect(shapesOf(setup, "large-title")).toMatchObject([{ text: "Garden", x: 32, size: 34 }]);
    expect(
      boxesOf(preview(setup))
        .get("folding")!
        .children.map(({ key }) => key),
    ).toEqual(["picture", "toolbar", "large-title"]);
  });

  it("leaves the title in the toolbar when the collapsing toolbar has none", () => {
    const setup = withFoldingBar('app:titleEnabled="false"');

    expect(textsOf(setup, "toolbar")).toEqual(["Garden"]);
    expect(placeOf(setup, "large-title")).toBeUndefined();
  });

  it("cuts a title that is too long for its toolbar", () => {
    const setup = { screen: { toolbar: true }, info: { appName: "Garden ".repeat(20) } };
    const [title] = textsOf(setup, "toolbar")!;

    expect(title).toMatch(/^Garden .*…$/);
    expect(measurer.advance(title!, { size: 20 })).toBeLessThanOrEqual(360 - 72 - 16);
  });

  it("carries the color of the status bar on behind the bar below it", () => {
    const strip = { kind: "rect", y: 24, height: 1, fill: "#222222" };

    expect(shapesOf({ screen: { toolbar: true } }, "screen")).toContainEqual(
      expect.objectContaining(strip),
    );
    expect(shapesOf({}, "screen")).not.toContainEqual(expect.objectContaining(strip));
  });

  it("can put the floating button on the edge of the bar", () => {
    const inject =
      'app:layout_anchor="@id/_app_bar"\napp:layout_anchorGravity="bottom|end"\nandroid:layout_gravity="center"';
    const setup = { screen: { toolbar: true, fab: { inject } } };

    // The middle of the button is at the lower edge of the bar.
    expect(placeOf(setup, "_fab")![1]).toBe(80 - 28);
  });

  it("draws a toolbar that the author put into the layout", () => {
    const setup: Setup = {
      views: [
        view(
          "LinearLayout",
          "bar",
          {
            convert: "androidx.appcompat.widget.Toolbar",
            width: MATCH_PARENT,
            inject: 'app:title="Shelf"\napp:titleTextColor="#ff0000"',
          },
          [view("LinearLayout", "icon", { width: 24, height: 24 })],
        ),
      ],
    };

    expect(placeOf(setup, "bar")).toEqual([0, 24, 360, 56]);
    expect(shapesOf(setup, "bar")).toMatchObject([
      { kind: "text", text: "Shelf", x: 16, color: "#ff0000" },
    ]);
    // The title is 50 wide, and the views of the author come after it.
    expect(placeOf(setup, "icon")).toEqual([66, 40, 24, 24]);
  });

  it("puts the floating button into its corner, above everything else", () => {
    const setup = { screen: { toolbar: true, fab: true } };

    expect(placeOf(setup, "_fab")).toEqual([288, 668, 56, 56]);
    expect(boxesOf(preview(setup)).get("_fab")!.view).toMatchObject({ id: "_fab" });
    expect([...boxesOf(preview(setup)).keys()].at(-1)).toBe("_fab");
  });

  it("shows neither a floating button nor a button in the toolbar without AppCompat", () => {
    const setup = { screen: { toolbar: true, fab: true }, libraries: PLAIN };

    expect(placeOf(setup, "_fab")).toBeUndefined();
    expect(shapesOf(setup, "toolbar")!.map(({ kind }) => kind)).toEqual(["rect", "text"]);
  });

  it("has no status bar when it fills the whole phone", () => {
    const setup = { screen: { fullscreen: true, toolbar: true } };

    expect(placeOf(setup, "status-bar")).toBeUndefined();
    expect(placeOf(setup, "toolbar")).toEqual([0, 0, 360, 56]);
    expect(placeOf(setup, "content")).toEqual([0, 56, 360, 684]);
  });

  it("lies on its side when it is made for that", () => {
    const setup = { screen: { orientation: "landscape", toolbar: true } } as const;

    expect(preview(setup)).toMatchObject({ width: 740, height: 360 });
    expect(placeOf(setup, "toolbar")).toEqual([0, 24, 740, 48]);
    expect(placeOf(setup, "content")).toEqual([0, 72, 740, 288]);
  });

  it("can be shown without its bars and in another size", () => {
    const setup = {
      screen: { toolbar: true },
      options: { showSystemBars: false, width: 200, height: 300 },
    };

    expect(preview(setup)).toMatchObject({ width: 200, height: 300 });
    expect([...boxesOf(preview(setup)).keys()]).toEqual(["screen", "root", "content"]);
    expect(placeOf(setup, "content")).toEqual([0, 0, 200, 300]);
  });

  it("follows Material 3 when the app uses it", () => {
    const setup = { screen: { toolbar: true }, libraries: MATERIAL_3 };

    expect(placeOf(setup, "toolbar")).toEqual([0, 24, 360, 64]);
    expect(shapesOf(setup, "toolbar")).toMatchObject([
      { kind: "rect" },
      { kind: "path", stroke: "#49454f" },
      { kind: "text", x: 60, size: 22, color: "#1d1b20" },
    ]);
    expect(shapesOf(setup, "screen")![0]).toMatchObject({ fill: "#fef7ff" });
  });

  it("writes white in the toolbar of a Material 3 app when its bar has a dark theme", () => {
    const colorsWith = (parent: string) =>
      shapesOf(
        {
          libraries: MATERIAL_3,
          screen: { toolbar: true },
          files: {
            "data/files/resource/values/styles.xml": `<resources>
              <style name="AppTheme.AppBarOverlay" parent="${parent}"/></resources>`,
          },
        },
        "toolbar",
      )!.flatMap((shape) => {
        if (shape.kind === "text") return [shape.color];
        return shape.kind === "path" ? [shape.stroke] : [];
      });

    expect(colorsWith("ThemeOverlay.MaterialComponents.Dark.ActionBar")).toEqual([
      "#ffffff",
      "#ffffff",
    ]);
    expect(colorsWith("ThemeOverlay.Material3")).toEqual(["#49454f", "#1d1b20"]);
  });

  it("keeps the colors of the app when the author took the theme away from the bar", () => {
    const layout = (
      theme: string,
    ) => `<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android">
      <com.google.android.material.appbar.AppBarLayout android:id="@+id/_app_bar" ${theme}>
        <androidx.appcompat.widget.Toolbar android:id="@+id/_toolbar"/>
      </com.google.android.material.appbar.AppBarLayout></LinearLayout>`;
    const titleWith = (theme: string) =>
      shapesOf(
        {
          libraries: MATERIAL_3,
          screen: { toolbar: true },
          files: {
            "data/files/resource/values/styles.xml": `<resources><style name="AppTheme.AppBarOverlay"
              parent="ThemeOverlay.MaterialComponents.Dark.ActionBar"/></resources>`,
            "data/files/resource/layout/main.xml": layout(theme),
          },
        },
        "_toolbar",
      )!.find((shape) => shape.kind === "text");

    expect(titleWith("")).toMatchObject({ color: "#1d1b20" });
    expect(titleWith('android:theme="@style/AppTheme.AppBarOverlay"')).toMatchObject({
      color: "#ffffff",
    });
  });

  it("uses the root that the author chose", () => {
    const root = {
      className: "RelativeLayout",
      attributes: { "android:padding": "10dp", "android:background": "#ff0000" },
    };
    const setup = { rootLayouts: { "main.xml": root } };

    expect(placeOf(setup, "content")).toEqual([10, 34, 340, 696]);
    expect(shapesOf(setup, "root")).toMatchObject([{ kind: "rect", fill: "#ff0000", height: 716 }]);
  });
});

describe("other layouts", () => {
  it("shows a drawer as a panel over the dimmed screen", () => {
    const setup = {
      screen: { drawer: true },
      layouts: { "_drawer_main.xml": CONTENT },
      layoutName: "_drawer_main.xml",
    };

    expect(preview(setup)).toMatchObject({ width: 360, height: 740 });
    expect(placeOf(setup, "dimmed-screen")).toEqual([0, 24, 360, 716]);
    expect(placeOf(setup, "drawer")).toEqual([0, 24, 320, 716]);
    expect(placeOf(setup, "content")).toEqual([0, 24, 320, 716]);
  });

  it("shows a custom view as high as it is, without any bars", () => {
    const setup = {
      customViews: ["row"],
      layouts: {
        "row.xml": [view("LinearLayout", "content", { width: MATCH_PARENT, height: 70 })],
        "empty.xml": [],
      },
    };

    expect(preview({ ...setup, layoutName: "row.xml" })).toMatchObject({ width: 360, height: 70 });
    expect(preview({ ...setup, layoutName: "empty.xml" })).toMatchObject({
      width: 360,
      height: 48,
    });
    expect(placeOf({ ...setup, layoutName: "row.xml" }, "status-bar")).toBeUndefined();
  });

  it.each(["missing.xml", "", "__proto__", "constructor", "_drawer_missing.xml"])(
    "do not exist with the name %j",
    (layoutName) => {
      expect(() => preview({ layoutName })).toThrow(
        expect.objectContaining({ name: "SwbError", code: "missing-file" }),
      );
    },
  );

  it("can be missing for a screen, which is empty then", () => {
    const project = buildProject({ screens: [{ name: "main", toolbar: true }] });
    delete project.layouts["main.xml"];
    const boxes = boxesOf(previewScreen(project, "main.xml", { measurer }));

    expect(boxes.get("root")!.children).toEqual([]);
    expect(boxes.has("toolbar")).toBe(true);
  });
});

describe("the pictures and colors of a project", () => {
  it("are the ones that the preview draws with", () => {
    const vector = `<vector xmlns:android="http://schemas.android.com/apk/res/android"
      android:width="24dp" android:height="18dp"/>`;
    const path = "data/files/resource/drawable/leaf.xml";
    const project = buildProject({ info: { colors: COLORS }, files: { [path]: vector } });

    expect(findImage(project, "leaf")).toEqual({
      name: "leaf",
      path,
      width: 24,
      height: 18,
      kind: "vector",
    });
    expect(findImage(project, "root")).toBeNull();
    expect(resolveColor(project, "@color/colorAccent")).toBe("#ff5722");
    expect(resolveColor(project, "@color/missing")).toBeNull();
  });
});

describe("the options", () => {
  it.each([Number.NaN, Infinity, 0, -5, 1e9])("survive a phone of the size %d", (size) => {
    const { width, height } = preview({ options: { width: size, height: size } });

    expect(width).toBeGreaterThan(0);
    expect(height).toBeLessThanOrEqual(10_000);
  });
});
