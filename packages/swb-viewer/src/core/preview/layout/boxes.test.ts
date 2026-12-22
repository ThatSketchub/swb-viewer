import { describe, expect, it } from "vitest";
import { buildProject } from "../../../../test/support/build-project";
import {
  MATCH_PARENT,
  VERTICAL,
  view,
  type ViewDescription,
  type ViewProperties,
} from "../../../../test/support/build-swb";
import { expectQuick } from "../../../../test/support/time";
import type { TextMeasurer } from "../../text/measure";
import type { SwbProject } from "../../types";
import { previewScreen, type PreviewBox } from "../index";

const measurer: TextMeasurer = {
  advance: (text, style) => text.length * style.size * 0.5,
  ink: (text, style) => text.length * style.size * 0.5,
};

const RED = 0xffff0000 | 0;

function showProject(project: SwbProject) {
  const options = { width: 100, height: 200, measurer, showSystemBars: false };
  return previewScreen(project, "main.xml", options);
}

const show = (views: ViewDescription[]) =>
  showProject(buildProject({ layouts: { "main.xml": views } }));

function allBoxes(root: PreviewBox): PreviewBox[] {
  return [root, ...root.children.flatMap(allBoxes)];
}

/** The box with this key. */
function find(views: ViewDescription[], key: string): PreviewBox {
  const box = allBoxes(show(views).root).find((entry) => entry.key === key);
  if (!box) throw new Error(`There is no box ${key}.`);
  return box;
}

const box = (id: string, width: number, height: number, properties: ViewProperties = {}) =>
  view("LinearLayout", id, { width, height, ...properties });
const frame = (id: string, properties: ViewProperties, children: ViewDescription[]) =>
  view(
    "LinearLayout",
    id,
    { convert: "FrameLayout", width: 50, height: 50, ...properties },
    children,
  );

describe("the boxes of a picture", () => {
  it("have the look that the author gave the view", () => {
    const inject = 'android:rotation="30"\nandroid:translationY="4dp"';
    expect(
      find([box("a", 20, 10, { alpha: 0.5, scaleX: 2, translationX: 3, inject })], "a"),
    ).toEqual({
      key: "a",
      view: expect.objectContaining({ id: "a" }),
      label: "LinearLayout",
      x: 0,
      y: 0,
      width: 20,
      height: 10,
      shapes: [],
      children: [],
      clip: true,
      scroll: "none",
      opacity: 0.5,
      rotation: 30,
      scaleX: 2,
      translationX: 3,
      translationY: 4,
    });
  });

  it("have different keys when the views have the same id", () => {
    const keys = allBoxes(
      show([
        box("a", 1, 1),
        box("a", 1, 1),
        box("a#2", 1, 1),
        box("__proto__", 1, 1),
        box("", 1, 1),
      ]).root,
    ).map(({ key }) => key);

    expect(keys).toEqual(["screen", "root", "a", "a#2", "a#2#2", "__proto__", "view"]);
  });

  it("come in the order in which Android draws them", () => {
    const high = 'android:elevation="4dp"';
    const parent = find(
      [
        frame("all", {}, [
          box("high", 9, 9, { inject: high }),
          box("low", 9, 9),
          box("last", 9, 9),
        ]),
      ],
      "all",
    );

    expect(parent.children.map(({ key }) => key)).toEqual(["low", "last", "high"]);
  });

  it("draw a button over the views after it, because Android raises it", () => {
    const parent = find(
      [frame("all", {}, [view("Button", "button"), box("cover", 50, 50)])],
      "all",
    );

    expect(parent.children.map(({ key }) => key)).toEqual(["cover", "button"]);
  });

  it("do not cut off the shadow of a view, only what sticks out of it", () => {
    const raised = { backgroundColor: RED, inject: 'android:elevation="4dp"' };
    const plain = find([frame("all", raised, [box("a", 10, 10)])], "all");
    const full = find([frame("all", raised, [box("a", 80, 10)])], "all");

    expect(plain).toMatchObject({ clip: false, children: [{ key: "a" }] });
    expect(full).toMatchObject({
      clip: false,
      shapes: [{ kind: "rect", elevation: 4 }],
      children: [
        {
          key: "all:content",
          view: null,
          clip: true,
          width: 50,
          height: 50,
          children: [{ key: "a" }],
        },
      ],
    });
  });

  it("cut off what reaches into the padding", () => {
    const parent = find([frame("all", { padding: 10 }, [box("a", 80, 10)])], "all");

    expect(parent.children).toMatchObject([
      { key: "all:content", x: 10, y: 10, width: 30, height: 30, children: [{ x: 0, y: 0 }] },
    ]);
  });

  it("cut off nothing when the author does not want it", () => {
    const parent = find(
      [
        frame("all", { padding: 10, inject: 'android:clipToPadding="false"' }, [
          frame("inner", { inject: 'android:clipChildren="false"' }, [box("a", 80, 10)]),
        ]),
      ],
      "all",
    );

    expect(parent).toMatchObject({
      clip: true,
      children: [{ key: "inner", clip: true, children: [{ key: "a", clip: false }] }],
    });
  });

  it("cut off the content of a card at its round corners", () => {
    const card = find(
      [
        view(
          "CardView",
          "card",
          { width: 50, height: 50, inject: 'app:cardCornerRadius="8dp"\napp:cardElevation="3dp"' },
          [box("a", MATCH_PARENT, MATCH_PARENT)],
        ),
      ],
      "card",
    );

    expect(card).toMatchObject({
      clip: false,
      shapes: [{ kind: "rect", radius: 8, elevation: 3 }],
      children: [{ key: "card:content", clipRadius: 8, clip: true, children: [{ key: "a" }] }],
    });
  });

  it("move only the content of a scroll view, inside its padding", () => {
    const scroll = find(
      [
        view(
          "ScrollView",
          "scroll",
          { width: 100, height: 100, padding: 10, backgroundColor: RED },
          [frame("a", { width: MATCH_PARENT }, [box("b", 10, 300)])],
        ),
      ],
      "scroll",
    );

    expect(scroll).toMatchObject({
      scroll: "none",
      shapes: [{ kind: "rect", width: 100, height: 100 }],
      children: [
        {
          key: "scroll:content",
          scroll: "vertical",
          x: 10,
          y: 10,
          width: 80,
          height: 80,
          children: [{ key: "a", y: 0, width: 80, height: 300 }],
        },
      ],
    });
  });
});

describe("harmful layouts", () => {
  it("shows only so many views", () => {
    const { root, notes } = show(
      Array.from({ length: 10_000 }, (_, index) => box(`v${index}`, 1, 1)),
    );

    expect(allBoxes(root)).toHaveLength(5_002);
    expect(notes).toEqual(["The preview shows the first 5,000 views and leaves out the others."]);
  });

  it("shows only so many boxes, however many rows the lists have", () => {
    const lists = Array.from({ length: 40 }, (_, index) =>
      view("GridView", `g${index}`, { width: MATCH_PARENT, height: 10, customView: "cell" }),
    );
    const cell = Array.from({ length: 30 }, (_, index) => box(`v${index}`, 1, 1));
    const project = buildProject({
      customViews: ["cell"],
      layouts: { "main.xml": lists, "cell.xml": cell },
    });

    const { root, notes } = showProject(project);
    const keys = allBoxes(root).map(({ key }) => key);
    expect(keys.length).toBeLessThanOrEqual(6_100);
    expect(new Set(keys).size).toBe(keys.length);
    expect(notes.length).toBeGreaterThan(0);
  });

  it("shows only so many lines of text", () => {
    const text = "a\\n".repeat(30);
    const views = Array.from({ length: 1_000 }, (_, index) =>
      view("TextView", `t${index}`, { text, height: 500 }),
    );

    const { root, notes } = show(views);
    const shapes = allBoxes(root).reduce((count, box) => count + box.shapes.length, 0);
    expect(shapes).toBe(20_000);
    expect(notes).toEqual([
      "The picture has more than 20,000 texts and areas. The last ones are left out.",
    ]);
  });

  it("stops at some depth", () => {
    let nested = box("deepest", 1, 1);
    for (let level = 0; level < 200; level++) {
      nested = view("LinearLayout", `v${level}`, { orientation: VERTICAL }, [nested]);
    }

    const { root, notes } = show([nested]);
    expect(allBoxes(root).length).toBeLessThan(70);
    expect(notes).toEqual(["Views that are more than 60 levels deep are left out."]);
  });

  it("does not measure for ever", () => {
    // Each of these layouts measures its content several times, so without a memory for the results
    // this would take more than 2 ** 50 steps.
    const nest = (convert: string) => {
      let nested = [view("TextView", "text", { text: "some words" })];
      for (let level = 0; level < 50; level++) {
        nested = [view("LinearLayout", `v${level}`, { convert, padding: 1 }, nested)];
      }
      return nested;
    };

    expectQuick(() => {
      expect(show(nest("RelativeLayout")).notes).toEqual([]);
      expect(show(nest("ConstraintLayout")).notes).toHaveLength(1);
    });
  });
});
