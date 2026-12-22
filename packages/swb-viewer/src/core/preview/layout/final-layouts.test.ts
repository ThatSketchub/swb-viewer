import { describe, expect, it } from "vitest";
import { buildProject } from "../../../../test/support/build-project";
import { MATCH_PARENT, view, type SwbDescription } from "../../../../test/support/build-swb";
import type { TextMeasurer } from "../../text/measure";
import { previewScreen, type PreviewBox } from "../index";
import { readFinalLayouts } from "./final-layouts";

const measurer: TextMeasurer = {
  advance: (text, style) => text.length * style.size * 0.5,
  ink: (text, style) => text.length * style.size * 0.5,
};

const NAMESPACES = `xmlns:android="http://schemas.android.com/apk/res/android"
  xmlns:app="http://schemas.android.com/apk/res-auto"`;
const FULL_WIDTH = `android:layout_width="match_parent" android:layout_height="wrap_content"`;

const VIEWS = [
  view("TextView", "title", { text: "Plants", textSize: 20 }),
  view("TextView", "text", { text: "All of them" }),
];

/** Every box by its key, with its place on a phone of 200 by 400. */
function show(description: SwbDescription) {
  const project = buildProject({ layouts: { "main.xml": VIEWS }, ...description });
  const { root, notes } = previewScreen(project, "main.xml", { measurer, width: 200, height: 400 });
  const boxes = new Map<string, PreviewBox>();
  const visit = (box: PreviewBox, x: number, y: number) => {
    boxes.set(box.key, { ...box, x: x + box.x, y: y + box.y });
    for (const child of box.children) visit(child, x + box.x, y + box.y);
  };
  visit(root, 0, 0);
  const placeOf = (key: string) => {
    const box = boxes.get(key);
    return box && [box.x, box.y, box.width, box.height];
  };
  return { project, boxes, notes, placeOf };
}

/** Puts a file of the author in the place of the layout of the screen. */
const withFile = (xml: string): SwbDescription => ({
  files: { "data/files/resource/layout/main.xml": xml },
});

/** Lets the author change the finished XML of the layout. */
const withCommand = (command: string, reference: string, text: string): SwbDescription => ({
  settings: { xml_command: "true" },
  files: {
    "data/command": JSON.stringify([
      { command, reference, distance: 0, before: 0, after: 0, input: `main.xml\n${text}` },
    ]),
  },
});

const textsOf = (box: PreviewBox | undefined) =>
  box!.shapes.flatMap((shape) => (shape.kind === "text" ? [shape.text] : []));

describe("a layout that the author changes with commands", () => {
  const changed = withCommand("find-replace", "Plants", "Trees");

  it("is drawn as the app gets it", () => {
    const { boxes, notes } = show(changed);

    expect(textsOf(boxes.get("title"))).toEqual(["Trees"]);
    expect(textsOf(boxes.get("text"))).toEqual(["All of them"]);
    expect(notes).toEqual([]);
  });

  it("still leads to the views of the project", () => {
    const { project, boxes } = show(changed);
    const views = project.layouts["main.xml"]!.all;

    expect(boxes.get("title")!.view).toBe(views.find(({ id }) => id === "title"));
    expect(boxes.get("text")!.view).toBe(views.find(({ id }) => id === "text"));
  });

  it("is drawn from the design, with a note, when it is damaged", () => {
    const { boxes, notes } = show(withCommand("find-replace", "<TextView", "<TextView <"));

    expect(textsOf(boxes.get("title"))).toEqual(["Plants"]);
    expect(notes).toEqual([
      "The author changes this layout with XML commands. The page Code shows the result.",
    ]);
  });
});

describe("a layout file of the author", () => {
  it("takes the place of the design", () => {
    const { boxes, notes, placeOf } = show(
      withFile(`<LinearLayout ${NAMESPACES} ${FULL_WIDTH} android:orientation="vertical">
        <FrameLayout ${FULL_WIDTH}><com.example.Magic android:id="@+id/title"
          android:layout_width="50dp" android:layout_height="30dp"/></FrameLayout>
        <View android:id="@+id/line" android:layout_width="match_parent"
          android:layout_height="2dp"/>
      </LinearLayout>`),
    );

    expect(placeOf("title")).toEqual([0, 24, 50, 30]);
    expect(placeOf("line")).toEqual([0, 54, 200, 2]);
    expect(boxes.has("text")).toBe(false);
    // Only a view that the project has can be chosen in the viewer.
    expect(boxes.get("title")!.view).toMatchObject({ id: "title" });
    expect(boxes.get("line")!.view).toBeNull();
    expect(notes).toEqual([
      "The author changes this layout with XML, so the picture can have other views than the list.",
    ]);
  });

  it("has the bars of the screen in it, which get the title and the button", () => {
    const { boxes, placeOf } = show({
      screens: [{ name: "main", toolbar: true }],
      info: { appName: "Garden" },
      ...withFile(`<androidx.coordinatorlayout.widget.CoordinatorLayout ${NAMESPACES} ${FULL_WIDTH}>
        <com.google.android.material.appbar.AppBarLayout android:id="@+id/_app_bar" ${FULL_WIDTH}>
          <androidx.appcompat.widget.Toolbar android:id="@+id/_toolbar"
            android:layout_width="match_parent" android:layout_height="?attr/actionBarSize"/>
        </com.google.android.material.appbar.AppBarLayout>
      </androidx.coordinatorlayout.widget.CoordinatorLayout>`),
    });

    expect(placeOf("_toolbar")).toEqual([0, 24, 200, 56]);
    expect(textsOf(boxes.get("_toolbar"))).toEqual(["Garden"]);
    expect(boxes.has("toolbar")).toBe(false);
  });

  it("is left out, with a note, when it is damaged", () => {
    const { boxes, notes } = show(withFile("<LinearLayout><TextView></LinearLayout>"));

    expect(textsOf(boxes.get("title"))).toEqual(["Plants"]);
    expect(notes).toEqual([
      "The author replaces this layout with a file that the preview cannot read.",
    ]);
  });

  it("can be included, although the project has no design for it", () => {
    const include = view("LinearLayout", "bar", {
      convert: "include",
      inject: 'android:layout_width="match_parent"\nandroid:layout_height="wrap_content"',
    });
    const { placeOf } = show({
      layouts: { "main.xml": [include] },
      files: {
        "data/files/resource/layout/bar.xml": `<LinearLayout ${NAMESPACES} ${FULL_WIDTH}>
          <View android:id="@+id/dot" android:layout_width="9dp" android:layout_height="7dp"/>
        </LinearLayout>`,
      },
    });

    expect(placeOf("bar")).toEqual([0, 24, 200, 7]);
    expect(placeOf("dot")).toEqual([0, 24, 9, 7]);
  });
});

describe("readFinalLayouts", () => {
  it("reads every layout once, and knows only the names of layouts", () => {
    const project = buildProject({ layouts: { "main.xml": VIEWS } });
    const layouts = readFinalLayouts(project);

    expect(readFinalLayouts(project)).toBe(layouts);
    expect(layouts.find("main.xml")).toEqual({
      file: project.layouts["main.xml"],
      isFromXml: false,
      hasOtherViews: false,
      note: null,
    });
    for (const name of ["__proto__", "constructor", "../main.xml", ""]) {
      expect(layouts.find(name)).toBeNull();
    }
  });

  it("survives a file that is deep and has odd names", () => {
    const deep = `<a ${NAMESPACES}>${"<b>".repeat(5_000)}${"</b>".repeat(5_000)}</a>`;
    const odd = `<LinearLayout ${NAMESPACES} ${FULL_WIDTH}>
      <__proto__ android:id="@+id/__proto__" __proto__="1" android:layout_width="${MATCH_PARENT}"/>
    </LinearLayout>`;

    expect(show(withFile(deep)).notes).toHaveLength(1);
    expect(show(withFile(odd)).boxes.has("__proto__")).toBe(true);
  });
});
