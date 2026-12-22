import { describe, expect, it } from "vitest";
import { buildProject } from "../../../../test/support/build-project";
import {
  block,
  Gravity,
  HORIZONTAL,
  MATCH_PARENT,
  onCreate,
  otherBlock,
  VERTICAL,
  view,
  viewEvent,
  WRAP_CONTENT,
  type SwbDescription,
  type ViewDescription,
  type ViewProperties,
} from "../../../../test/support/build-swb";
import type { TextMeasurer } from "../../text/measure";
import { previewScreen, type PreviewBox, type ScreenPreview } from "../index";

/** Every letter is half as wide as the text is high. */
const measurer: TextMeasurer = {
  advance: (text, style) => Array.from(text).length * style.size * 0.5,
  ink: (text, style) => Array.from(text).length * style.size * 0.5,
};

/** Shows the views on a screen of 100 by 200, without any bars. */
function show(views: ViewDescription[], description: SwbDescription = {}): ScreenPreview {
  const project = buildProject({
    ...description,
    layouts: { "main.xml": views, ...description.layouts },
  });
  return previewScreen(project, "main.xml", {
    width: 100,
    height: 200,
    measurer,
    showSystemBars: false,
  });
}

type Place = [x: number, y: number, width: number, height: number];

/** Where every view is, from the top left corner of the screen. */
function placesIn(preview: ScreenPreview): Record<string, Place> {
  const places: Record<string, Place> = {};
  visitBoxes(preview.root, (box, x, y) => {
    if (box.view) places[box.key] = [x, y, box.width, box.height];
  });
  return places;
}

function visitBoxes(
  box: PreviewBox,
  visit: (box: PreviewBox, x: number, y: number) => void,
  left = 0,
  top = 0,
): void {
  const [x, y] = [round(left + box.x), round(top + box.y)];
  visit(box, x, y);
  for (const child of box.children) visitBoxes(child, visit, x, y);
}

/** The heights on the screen at which the texts stand, in their order. */
function textLinesOf(views: ViewDescription[]): number[] {
  const lines: number[] = [];
  visitBoxes(show(views).root, ({ shapes }, _x, y) => {
    for (const shape of shapes) if (shape.kind === "text") lines.push(y + shape.y);
  });
  return lines;
}

const round = (value: number) => Math.round(value * 100) / 100;
const place = (views: ViewDescription[], description?: SwbDescription) =>
  placesIn(show(views, description));

/** A view of a known size. */
const box = (id: string, width: number, height: number, properties: ViewProperties = {}) =>
  view("LinearLayout", id, { width, height, ...properties });

const row = (id: string, properties: ViewProperties, children: ViewDescription[]) =>
  view("LinearLayout", id, { orientation: HORIZONTAL, ...properties }, children);
const column = (id: string, properties: ViewProperties, children: ViewDescription[]) =>
  view("LinearLayout", id, { orientation: VERTICAL, ...properties }, children);

/** A container that the author picked by its class name. */
const custom = (
  convert: string,
  id: string,
  properties: ViewProperties,
  children: ViewDescription[],
) => view("LinearLayout", id, { convert, ...properties }, children);

describe("LinearLayout", () => {
  it("puts views below each other, with their margins", () => {
    expect(place([box("a", 40, 20, { margin: 5 }), box("b", 10, 10)])).toEqual({
      a: [5, 5, 40, 20],
      b: [0, 30, 10, 10],
    });
  });

  it("puts views next to each other, inside its padding", () => {
    const places = place([
      row("line", { width: MATCH_PARENT, padding: 4 }, [box("a", 20, 10), box("b", 30, 15)]),
    ]);

    expect(places).toEqual({ line: [0, 0, 100, 23], a: [4, 4, 20, 10], b: [24, 4, 30, 15] });
  });

  it("shares the room by weight", () => {
    const places = place([
      row("line", { width: MATCH_PARENT }, [
        box("fixed", 20, 10),
        box("one", 0, 10, { weight: 1 }),
        box("three", 0, 10, { weight: 3 }),
      ]),
    ]);

    expect(places).toMatchObject({ one: [20, 0, 20, 10], three: [40, 0, 60, 10] });
  });

  it("leaves room free when the weights do not reach the sum", () => {
    const places = place([
      row("line", { width: MATCH_PARENT, weightSum: 4 }, [box("one", 0, 10, { weight: 1 })]),
    ]);

    expect(places).toMatchObject({ one: [0, 0, 25, 10] });
  });

  it("adds the shares to the sizes that the views have already", () => {
    const places = place([
      row("line", { width: MATCH_PARENT }, [
        row("wide", { weight: 1 }, [box("a", 20, 10)]),
        row("small", { weight: 1 }, [box("b", 10, 10)]),
      ]),
    ]);

    expect(places).toMatchObject({ wide: [0, 0, 55, 10], small: [55, 0, 45, 10] });
  });

  it("makes views with a weight smaller when there is not enough room", () => {
    const places = place([
      row("line", { width: MATCH_PARENT }, [
        box("a", 80, 10, { weight: 1 }),
        box("b", 80, 10, { weight: 1 }),
      ]),
    ]);

    expect(places).toMatchObject({ a: [0, 0, 50, 10], b: [50, 0, 50, 10] });
  });

  it("shares the height of the screen in a column", () => {
    const places = place([
      box("top", 100, 50),
      box("rest", MATCH_PARENT, 0, { weight: 1 }),
      box("bottom", 100, 30),
    ]);

    expect(places).toMatchObject({ rest: [0, 50, 100, 120], bottom: [0, 170, 100, 30] });
  });

  it("gives the first view all the room when it fills the parent", () => {
    const places = place([
      box("all", MATCH_PARENT, MATCH_PARENT),
      box("late", 100, 30),
      box("none", MATCH_PARENT, MATCH_PARENT),
    ]);

    expect(places).toEqual({
      all: [0, 0, 100, 200],
      late: [0, 200, 100, 30],
      none: [0, 230, 100, 0],
    });
  });

  it("moves its views together to where its gravity points", () => {
    const places = place([
      column("all", { width: 100, height: 200, gravity: Gravity.right | Gravity.bottom }, [
        box("a", 20, 10),
        box("b", 30, 10),
      ]),
      column("off", { width: 0, height: 0 }, []),
    ]);

    expect(places).toMatchObject({ a: [80, 180, 20, 10], b: [70, 190, 30, 10] });
  });

  it("lets the gravity of a view win over the one of its parent", () => {
    const places = place([
      column("all", { width: 100, height: 100, gravity: Gravity.centerHorizontal }, [
        box("a", 20, 10),
        box("b", 20, 10, { layoutGravity: Gravity.right, marginRight: 5 }),
      ]),
    ]);

    expect(places).toMatchObject({ a: [40, 0, 20, 10], b: [75, 10, 20, 10] });
  });

  it("is as large as its views need it to be", () => {
    const places = place([
      column("wrap", {}, [
        box("a", 30, 10, { margin: 5 }),
        row("line", {}, [box("b", 20, 20), box("c", 25, 5)]),
      ]),
    ]);

    expect(places).toMatchObject({ wrap: [0, 0, 45, 40], line: [0, 20, 45, 20] });
  });

  it("stretches views that fill a parent which is as large as its content", () => {
    const places = place([
      column("wrap", { padding: 5 }, [
        box("a", 30, 10),
        box("line", MATCH_PARENT, 1),
        box("b", 10, 10),
      ]),
    ]);

    expect(places).toMatchObject({ wrap: [0, 0, 40, 31], line: [5, 15, 30, 1] });
  });

  it("does not grow beyond the room of its parent", () => {
    const places = place([row("wrap", {}, [box("a", 80, 10), box("b", 80, 10)])]);

    expect(places).toMatchObject({ wrap: [0, 0, 100, 10], b: [80, 0, 80, 10] });
  });

  it("keeps the margins of a row whose gravity only speaks about left and right", () => {
    const places = place([
      row("line", { width: MATCH_PARENT, gravity: Gravity.right }, [
        box("a", 20, 10, { marginTop: 8 }),
      ]),
    ]);

    expect(places).toMatchObject({ a: [80, 8, 20, 10] });
  });

  it("forgets the margin of a view in a row whose own gravity names no height, as Android does", () => {
    const places = place([
      row("line", { width: MATCH_PARENT }, [
        box("a", 20, 10, { marginTop: 8, layoutGravity: Gravity.centerHorizontal }),
      ]),
    ]);

    expect(places).toMatchObject({ line: [0, 0, 100, 18], a: [0, 0, 20, 10] });
  });

  it.each([
    ["top", Gravity.top],
    ["bottom", Gravity.bottom],
  ])("stands texts of different sizes on one line at the %s", (_, gravity) => {
    const lines = textLinesOf([
      row("line", { width: MATCH_PARENT, height: 60, gravity }, [
        view("TextView", "small", { text: "a", textSize: 10 }),
        view("TextView", "large", { text: "a", textSize: 20 }),
      ]),
    ]);

    expect(lines).toHaveLength(2);
    expect(lines[0]).toBeCloseTo(lines[1]!, 1);
  });

  it("stands a text on one line with the texts inside other containers", () => {
    const lines = textLinesOf([
      row("line", { width: MATCH_PARENT, height: 90 }, [
        view("TextView", "text", { text: "a", textSize: 10 }),
        view("RelativeLayout", "relative", {}, [
          view("TextView", "below", {
            text: "a",
            textSize: 30,
            parentAttributes: { "android:layout_below": "@id/first" },
          }),
          view("TextView", "first", { text: "a", textSize: 20 }),
        ]),
        view("TextInputLayout", "field", { padding: 6 }, [
          view("EditText", "input", { text: "a", textSize: 14 }),
        ]),
      ]),
    ]);

    const [text, , first, input] = lines;
    expect(first).toBeCloseTo(text!, 1);
    expect(input).toBeCloseTo(text!, 1);
  });

  it("does not stand texts on one line when they are in the middle", () => {
    const places = place([
      row("line", { width: MATCH_PARENT, height: 60, gravity: Gravity.centerVertical }, [
        view("TextView", "small", { text: "a", textSize: 10, height: 20 }),
        view("TextView", "large", { text: "a", textSize: 20, height: 40 }),
      ]),
    ]);

    expect([places.small![1], places.large![1]]).toEqual([20, 10]);
  });

  it("leaves out views that are gone, and keeps the room of invisible ones", () => {
    const preview = show([
      box("gone", 10, 10, { inject: 'android:visibility="gone"' }),
      box("invisible", 10, 10, { inject: 'android:visibility="invisible"' }),
      box("visible", 10, 10),
    ]);

    expect(placesIn(preview)).toEqual({ invisible: [0, 0, 10, 10], visible: [0, 10, 10, 10] });
    expect(preview.root.children[0]!.children[0]!.isHidden).toBe(true);
    expect(preview.notes).toEqual([
      "These views are hidden when the screen opens, so the preview leaves them out: gone.",
    ]);
  });
});

describe("the size of a view", () => {
  it("follows the attributes that the author typed", () => {
    const places = place([
      box("size", 10, 10, {
        inject: 'android:layout_width="50dp"\nandroid:layout_height="wrap_content"',
      }),
      box("least", 10, 10, {
        inject: 'android:layout_width="wrap_content"\nandroid:minWidth="30dp"',
      }),
    ]);

    expect(places).toEqual({ size: [0, 0, 50, 0], least: [0, 0, 30, 10] });
  });

  it("can have a maximum", () => {
    const places = place([
      view("ImageView", "picture", {
        width: WRAP_CONTENT,
        height: 10,
        resName: "none",
        inject: 'android:minWidth="60dp"\nandroid:maxWidth="20dp"',
      }),
      view("TextView", "text", { text: "a long text", inject: 'android:maxWidth="40dp"' }),
    ]);

    expect(places.text![2]).toBeLessThanOrEqual(40);
  });

  it.each([2 ** 31, -(2 ** 31), Number.MAX_SAFE_INTEGER, -7, Number.NaN, 1e308])(
    "stays in a range that can be drawn for %d",
    (size) => {
      const places = place([
        column("outer", {}, [box("a", size, size, { margin: size, padding: size, weight: size })]),
      ]);

      for (const value of Object.values(places).flat()) {
        expect(Number.isFinite(value)).toBe(true);
        expect(Math.abs(value)).toBeLessThanOrEqual(1_000_000);
      }
      for (const [, , width, height] of Object.values(places)) {
        expect(Math.min(width, height)).toBeGreaterThanOrEqual(0);
      }
    },
  );
});

describe("RelativeLayout", () => {
  const relative = (children: ViewDescription[], properties: ViewProperties = {}) =>
    place([view("RelativeLayout", "all", { width: 100, height: 100, ...properties }, children)]);
  /** A view of 20 by 10 with rules such as `below` and `centerInParent`. */
  const ruled = (id: string, rules: Record<string, string>, properties: ViewProperties = {}) =>
    box(id, 20, 10, {
      parentAttributes: Object.fromEntries(
        Object.entries(rules).map(([name, value]) => [`android:layout_${name}`, value]),
      ),
      ...properties,
    });

  it("puts views at the sides and in the middle of the parent", () => {
    const places = relative([
      ruled("start", {}),
      ruled("corner", { alignParentRight: "true", alignParentBottom: "true" }, { margin: 5 }),
      ruled("middle", { centerInParent: "true" }),
      ruled("side", { centerVertical: "true", alignParentRight: "true" }),
    ]);

    expect(places).toMatchObject({
      start: [0, 0, 20, 10],
      corner: [75, 85, 20, 10],
      middle: [40, 45, 20, 10],
      side: [80, 45, 20, 10],
    });
  });

  it("puts views next to other views, whatever their order", () => {
    const places = relative([
      ruled("after", { below: "@id/middle", toRightOf: "@id/middle" }, { marginLeft: 3 }),
      ruled("before", { above: "@+id/middle", toLeftOf: "@id/middle" }),
      ruled("middle", { centerInParent: "true" }),
    ]);

    expect(places).toMatchObject({ after: [63, 55, 20, 10], before: [20, 35, 20, 10] });
  });

  it("lines views up with the edges of other views", () => {
    const places = relative([
      ruled("first", {}, { marginLeft: 10 }),
      ruled("second", { below: "@id/first", alignParentRight: "true" }),
      ruled("between", {
        alignLeft: "@id/first",
        alignRight: "@id/second",
        below: "@id/second",
      }),
      ruled("inside", { alignTop: "@id/second", alignBottom: "@id/between" }),
    ]);

    expect(places).toMatchObject({ between: [10, 20, 90, 10], inside: [0, 10, 20, 20] });
  });

  it("gives a view that fills the parent the room that the others leave", () => {
    const places = relative([
      ruled("icon", { alignParentRight: "true" }),
      ruled("text", { toLeftOf: "@id/icon" }, { width: MATCH_PARENT, marginLeft: 5 }),
    ]);

    expect(places).toMatchObject({ text: [5, 0, 75, 10] });
  });

  it("reads rules from the attributes that the author typed", () => {
    const places = relative([
      box("a", 20, 10, { inject: 'android:layout_centerHorizontal="true"' }),
    ]);

    expect(places).toMatchObject({ a: [40, 0, 20, 10] });
  });

  it("is as large as its views need it to be", () => {
    const places = relative(
      [ruled("a", {}, { width: 30 }), ruled("b", { below: "@id/a" }, { margin: 5 })],
      { width: WRAP_CONTENT, height: WRAP_CONTENT, padding: 2 },
    );

    expect(places).toMatchObject({ all: [0, 0, 34, 34], b: [7, 17, 20, 10] });
  });

  it("finds the middle when it is as large as its content", () => {
    const places = relative(
      [ruled("a", {}, { width: 60 }), ruled("b", { centerInParent: "true" })],
      {
        width: WRAP_CONTENT,
        height: WRAP_CONTENT,
      },
    );

    expect(places).toMatchObject({ all: [0, 0, 60, 10], b: [20, 0, 20, 10] });
  });

  it("goes on with the rule of a view that is gone", () => {
    const places = relative([
      ruled("a", {}),
      ruled("b", { below: "@id/a" }, { inject: 'android:visibility="gone"' }),
      ruled("c", { below: "@id/b" }),
    ]);

    expect(places).toMatchObject({ c: [0, 10, 20, 10] });
  });

  it("still places views whose rules form a circle", () => {
    const preview = show([
      view("RelativeLayout", "all", { width: 100, height: 100 }, [
        ruled("a", { below: "@id/b" }),
        ruled("b", { below: "@id/c" }),
        ruled("c", { below: "@id/a" }),
        ruled("self", { below: "@id/self", toRightOf: "@id/missing" }),
      ]),
    ]);

    expect(Object.keys(placesIn(preview)).sort()).toEqual(["a", "all", "b", "c", "self"]);
    expect(preview.notes).toEqual([expect.stringContaining("form a circle")]);
  });

  it("stands texts on the line of another text", () => {
    const places = relative([
      view("TextView", "large", { text: "a", textSize: 24 }),
      view("TextView", "small", {
        text: "a",
        textSize: 12,
        parentAttributes: {
          "android:layout_toRightOf": "@id/large",
          "android:layout_alignBaseline": "@id/large",
        },
      }),
    ]);

    // The first line of Roboto stands 1.056 times the text size below the top.
    expect(places.small![1]).toBeCloseTo((24 - 12) * 1.056, 0);
  });
});

describe("FrameLayout and its relatives", () => {
  it("lays views on each other, where their gravity points", () => {
    const places = place([
      custom("FrameLayout", "all", { width: 100, height: 100, padding: 10 }, [
        box("a", 20, 10),
        box("b", 20, 10, { inject: 'android:layout_gravity="bottom|end"' }),
        box("c", 20, 10, { inject: 'android:layout_gravity="center"', marginLeft: 6 }),
      ]),
    ]);

    expect(places).toMatchObject({
      a: [10, 10, 20, 10],
      b: [70, 80, 20, 10],
      c: [46, 45, 20, 10],
    });
  });

  it("is as large as its largest view, and stretches the ones that fill it", () => {
    const places = place([
      custom("FrameLayout", "all", {}, [
        box("back", MATCH_PARENT, MATCH_PARENT),
        box("a", 30, 10, { margin: 5 }),
      ]),
    ]);

    expect(places).toMatchObject({ all: [0, 0, 40, 20], back: [0, 0, 40, 20] });
  });

  it("lets the content of a scroll view be higher than the screen", () => {
    const preview = show([
      view("ScrollView", "scroll", { width: MATCH_PARENT, height: MATCH_PARENT }, [
        column("content", { width: MATCH_PARENT }, [box("a", 10, 150), box("b", 10, 150)]),
      ]),
    ]);

    expect(placesIn(preview)).toMatchObject({
      scroll: [0, 0, 100, 200],
      content: [0, 0, 100, 300],
      b: [0, 150, 10, 150],
    });
    expect(preview.root.children[0]!.children[0]!.scroll).toBe("vertical");
  });

  it("lets the content of a horizontal scroll view be wider than the screen", () => {
    const preview = show([
      view("HorizontalScrollView", "scroll", { width: MATCH_PARENT }, [
        row("content", {}, [box("a", 80, 10), box("b", 80, 20)]),
      ]),
    ]);

    expect(placesIn(preview)).toMatchObject({
      scroll: [0, 0, 100, 20],
      content: [0, 0, 160, 20],
    });
    expect(preview.root.children[0]!.children[0]!.scroll).toBe("horizontal");
  });

  it("ignores the fixed size of the content in the direction that scrolls", () => {
    const content = column("content", { width: MATCH_PARENT, height: 20 }, [box("a", 10, 150)]);
    const places = place([view("ScrollView", "scroll", { width: MATCH_PARENT }, [content])]);

    expect(places).toMatchObject({ scroll: [0, 0, 100, 150], content: [0, 0, 100, 150] });
  });

  it("only fills a scroll view with small content when the author asks for it", () => {
    const scroll = (id: string, inject: string) =>
      view("ScrollView", id, { width: 100, height: 100, inject }, [
        column(`${id}-content`, { width: MATCH_PARENT, height: MATCH_PARENT }, [
          box(`${id}-a`, 10, 10),
        ]),
      ]);
    const places = place([scroll("plain", ""), scroll("full", 'android:fillViewport="true"')]);

    expect(places["plain-content"]).toEqual([0, 0, 100, 10]);
    expect(places["full-content"]).toEqual([0, 100, 100, 100]);
  });

  it("gives the only view of a SwipeRefreshLayout all its room", () => {
    const places = place([
      custom("androidx.swiperefreshlayout.widget.SwipeRefreshLayout", "all", { height: 80 }, [
        box("a", 10, 10),
        box("b", 10, 10),
      ]),
    ]);

    expect(places).toEqual({ all: [0, 0, 100, 80], a: [0, 0, 100, 80], b: [0, 0, 0, 0] });
  });

  it("puts the views in a refresh layout of another library on each other", () => {
    const places = place([
      custom("com.example.MaterialRefreshLayout", "all", { width: MATCH_PARENT, height: 80 }, [
        box("a", 10, 10),
        box("b", 20, 20),
      ]),
    ]);

    expect(places).toMatchObject({ a: [0, 0, 10, 10], b: [0, 0, 20, 20] });
  });

  it("does not make a bar lower because of a maximum, which is about its line", () => {
    const heightWith = (more: string) =>
      place([
        view("ProgressBar", "bar", {
          width: MATCH_PARENT,
          inject: `style="?android:attr/progressBarStyleHorizontal"${more}`,
        }),
      ]).bar![3];

    expect(heightWith('\nandroid:maxHeight="4dp"')).toBe(heightWith(""));
    expect(heightWith("")).toBe(16);
  });

  it("leaves out the panels of a drawer layout, which are closed at first", () => {
    const places = place([
      custom("androidx.drawerlayout.widget.DrawerLayout", "all", { width: MATCH_PARENT }, [
        box("screen", 30, 40),
        box("panel", 30, 90, { inject: 'android:layout_gravity="start"' }),
      ]),
    ]);

    expect(places).toEqual({ all: [0, 0, 100, 40], screen: [0, 0, 30, 40] });
  });

  it("says that the panels of a drawer layout are hidden, once for each", () => {
    const { notes } = show([
      custom("androidx.drawerlayout.widget.DrawerLayout", "all", { width: MATCH_PARENT }, [
        box("screen", 30, 40),
        box("left", 30, 90, { inject: 'android:layout_gravity="start"' }),
        box("right", 30, 90, {
          inject: 'android:layout_gravity="end"\nandroid:visibility="gone"',
        }),
      ]),
    ]);

    expect(notes).toEqual([
      "These views are hidden when the screen opens, so the preview leaves them out: right, left.",
    ]);
  });

  it("keeps the padding of a card inside its content", () => {
    const places = place([
      view("CardView", "card", { width: 100, height: 60, padding: 7 }, [
        box("a", MATCH_PARENT, 10),
      ]),
    ]);

    expect(places).toMatchObject({ a: [7, 7, 86, 10] });
  });

  it("ignores the padding of a layout that the author turned into a card", () => {
    const card = (inject: string) =>
      place([
        custom(
          "com.google.android.material.card.MaterialCardView",
          "card",
          { width: 100, height: 60, padding: 7, inject },
          [box("a", MATCH_PARENT, 10)],
        ),
      ]).a;

    expect(card("")).toEqual([0, 0, 100, 10]);
    expect(card('app:contentPadding="3dp"')).toEqual([3, 3, 94, 10]);
  });

  it("makes a card smaller when its shadow has to fit inside", () => {
    const places = place([
      view(
        "CardView",
        "card",
        {
          width: 100,
          height: 60,
          inject:
            'app:cardUseCompatPadding="true"\napp:cardElevation="4dp"\napp:cardCornerRadius="0dp"',
        },
        [box("a", MATCH_PARENT, MATCH_PARENT)],
      ),
    ]);

    expect(places).toMatchObject({ a: [4, 6, 92, 48] });
  });
});

describe("containers from libraries", () => {
  it("starts the content of a CoordinatorLayout below the app bar", () => {
    const places = place([
      custom(
        "androidx.coordinatorlayout.widget.CoordinatorLayout",
        "all",
        { width: MATCH_PARENT, height: 100 },
        [
          box("content", MATCH_PARENT, MATCH_PARENT, {
            inject: 'app:layout_behavior="@string/appbar_scrolling_view_behavior"',
          }),
          custom(
            "com.google.android.material.appbar.AppBarLayout",
            "bar",
            { width: MATCH_PARENT },
            [box("tabs", MATCH_PARENT, 30)],
          ),
          box("button", 20, 20, {
            inject: 'app:layout_anchor="@id/bar"\napp:layout_anchorGravity="bottom|end"',
            marginRight: 10,
          }),
        ],
      ),
    ]);

    expect(places).toMatchObject({
      bar: [0, 0, 100, 30],
      content: [0, 30, 100, 70],
      button: [70, 20, 20, 20],
    });
  });

  it("ties the sides of views in a ConstraintLayout", () => {
    const tied = (id: string, width: number, constraints: Record<string, string>) =>
      box(id, width, 10, {
        inject: Object.entries(constraints)
          .map(([name, value]) => `app:layout_constraint${name}="${value}"`)
          .join("\n"),
      });
    const preview = show([
      custom(
        "androidx.constraintlayout.widget.ConstraintLayout",
        "all",
        { width: 100, height: 100 },
        [
          tied("middle", 20, {
            Start_toStartOf: "parent",
            End_toEndOf: "parent",
            Top_toTopOf: "parent",
            Bottom_toBottomOf: "parent",
          }),
          tied("filled", 0, {
            Start_toEndOf: "@id/middle",
            End_toEndOf: "parent",
            Top_toBottomOf: "@id/middle",
          }),
          tied("quarter", 20, {
            Start_toStartOf: "parent",
            End_toEndOf: "parent",
            Horizontal_bias: "0.25",
          }),
        ],
      ),
    ]);

    expect(placesIn(preview)).toMatchObject({
      middle: [40, 45, 20, 10],
      filled: [60, 55, 40, 10],
      quarter: [20, 0, 20, 10],
    });
    expect(preview.notes).toEqual([
      "The positions of the views inside ConstraintLayout are not exact.",
    ]);
  });

  it("does not tie a view to one that has no id", () => {
    const constraint = "androidx.constraintlayout.widget.ConstraintLayout";
    const file = `<${constraint} xmlns:android="http://schemas.android.com/apk/res/android"
      xmlns:app="http://schemas.android.com/apk/res-auto"
      android:layout_width="match_parent" android:layout_height="match_parent">
        <View android:id="@+id/top" android:layout_width="match_parent"
          android:layout_height="20dp" app:layout_constraintTop_toTopOf="parent"/>
        <FrameLayout android:layout_width="match_parent" android:layout_height="0dp"
          app:layout_constraintTop_toBottomOf="@id/top"
          app:layout_constraintBottom_toBottomOf="parent"/>
      </${constraint}>`;
    const { root } = show([], { files: { "data/files/resource/layout/main.xml": file } });

    expect(root.children[0]!.children).toMatchObject([
      { key: "top", y: 0, height: 20 },
      { key: "view", y: 20, height: 180 },
    ]);
  });

  it("wraps the views of a FlexboxLayout, and shares the room that is left", () => {
    const places = place([
      custom(
        "com.google.android.flexbox.FlexboxLayout",
        "all",
        { inject: 'app:flexWrap="wrap"\napp:justifyContent="center"' },
        [
          box("a", 60, 10),
          box("b", 60, 10),
          box("c", 20, 10, { inject: 'app:layout_flexGrow="1"' }),
        ],
      ),
    ]);

    expect(places).toMatchObject({
      all: [0, 0, 100, 20],
      a: [20, 0, 60, 10],
      b: [0, 10, 60, 10],
      c: [60, 10, 40, 10],
    });
  });

  it("keeps room for the label of a text field instead of its margin", () => {
    const field = (style: string) =>
      place([
        view("TextInputLayout", "box", { width: MATCH_PARENT, inject: `style="@style/${style}"` }, [
          view("EditText", "field", { width: MATCH_PARENT, height: 40, marginTop: 9 }),
        ]),
      ]);

    // Half of a label of 12 sp stands above the line. In a filled box, the label is inside.
    const outlined = field("Widget.MaterialComponents.TextInputLayout.OutlinedBox");
    expect(outlined).toMatchObject({ box: [0, 0, 100, 45.57], field: [0, 5.57, 100, 40] });
    const filled = field("Widget.MaterialComponents.TextInputLayout.FilledBox");
    expect(filled).toMatchObject({ box: [0, 0, 100, 49], field: [0, 9, 100, 40] });
  });

  it("puts chips into lines with a gap between them", () => {
    const places = place([
      custom("com.google.android.material.chip.ChipGroup", "all", { width: MATCH_PARENT }, [
        box("a", 40, 10),
        box("b", 40, 10),
        box("c", 40, 10),
      ]),
    ]);

    expect(places).toMatchObject({ b: [48, 0, 40, 10], c: [0, 10, 40, 10] });
  });

  it("puts the cells of a GridLayout into columns", () => {
    const places = place([
      custom("GridLayout", "all", { inject: 'android:columnCount="2"' }, [
        box("a", 20, 10),
        box("b", 10, 30),
        box("c", 40, 10, { margin: 5 }),
      ]),
    ]);

    expect(places).toMatchObject({
      all: [0, 0, 60, 50],
      b: [50, 0, 10, 30],
      c: [5, 35, 40, 10],
    });
  });

  it("reads the kind of an unknown class from its name", () => {
    const preview = show([
      custom("com.example.RoundLinearLayout", "line", {}, [box("a", 20, 10), box("b", 20, 10)]),
      custom("com.example.Magic", "magic", {}, [box("c", 20, 10), box("d", 20, 10)]),
    ]);

    expect(placesIn(preview)).toMatchObject({ b: [20, 0, 20, 10], d: [0, 10, 20, 10] });
    expect(preview.notes).toEqual([
      "The positions of the views inside RoundLinearLayout are not exact.",
      "The positions of the views inside Magic are not exact.",
    ]);
  });
});

describe("views that show another layout", () => {
  const note = {
    customViews: ["note"],
    layouts: { "note.xml": [box("dot", 10, 20, { margin: 5 })] },
  };

  it("shows three rows in a list, with a line between them", () => {
    const preview = show(
      [
        view("ListView", "list", {
          width: MATCH_PARENT,
          height: 150,
          customView: "note",
          dividerHeight: 2,
        }),
      ],
      note,
    );

    expect(placesIn(preview)).toEqual({
      list: [0, 0, 100, 150],
      "list/1/dot": [5, 5, 10, 20],
      "list/2/dot": [5, 37, 10, 20],
      "list/3/dot": [5, 69, 10, 20],
    });
    const list = preview.root.children[0]!.children[0]!;
    expect(list.scroll).toBe("vertical");
    expect(list.children[0]!.shapes).toEqual([
      expect.objectContaining({ x: 0, y: 30, width: 100, height: 2 }),
      expect.objectContaining({ x: 0, y: 62, width: 100, height: 2 }),
    ]);
  });

  it("measures only one row when the height of a list has no limit", () => {
    const places = place(
      [
        view("ScrollView", "scroll", { width: MATCH_PARENT, height: MATCH_PARENT }, [
          view("ListView", "list", { width: MATCH_PARENT, customView: "note" }),
        ]),
      ],
      note,
    );

    expect(places.list).toEqual([0, 0, 100, 30]);
  });

  it("makes a list as wide as its widest row, and a RecyclerView lets rows be narrower", () => {
    const row = { "note.xml": [box("dot", 10, 20)] };
    const list = (type: "ListView" | "RecyclerView") =>
      place(
        [view("HorizontalScrollView", "all", {}, [view(type, "list", { customView: "note" })])],
        { ...note, layouts: row },
      ).list;

    // A ListView also keeps room for its scroll bar, and shows one row where it has no limit.
    expect(list("ListView")![2]).toBe(14);
    expect(list("RecyclerView")![2]).toBe(10);
  });

  it("makes a RecyclerView that wraps as wide as its widest row, also in a limited room", () => {
    const list = (type: "ListView" | "RecyclerView") =>
      place([view(type, "list", { width: WRAP_CONTENT, customView: "note" })], {
        ...note,
        layouts: { "note.xml": [box("dot", 10, 20)] },
      }).list![2];

    expect(list("RecyclerView")).toBe(10);
    expect(list("ListView")).toBe(100);
  });

  it("shows one row of a list without a limit, with room for the shadows that it asks for", () => {
    const heightOf = (inject: string) =>
      place(
        [
          view("ScrollView", "scroll", { width: MATCH_PARENT }, [
            view("ListView", "list", { width: MATCH_PARENT, customView: "note", inject }),
          ]),
        ],
        note,
      ).list![3];

    expect(heightOf("")).toBe(30);
    expect(heightOf('android:requiresFadingEdge="vertical"')).toBe(54);
    expect(heightOf('android:requiresFadingEdge="vertical"\nandroid:fadingEdgeLength="5dp"')).toBe(
      40,
    );
  });

  it("arranges the items as the blocks of the screen say", () => {
    const places = place(
      [
        view("RecyclerView", "side", { width: MATCH_PARENT, customView: "note" }),
        view("GridView", "grid", { width: MATCH_PARENT, height: 80, customView: "note" }),
      ],
      {
        ...note,
        logic: {
          "MainActivity.java": {
            scripts: [
              onCreate([
                otherBlock(
                  {
                    opCode: "recyclerSetLayoutManagerHorizontal",
                    type: " ",
                    spec: "%m.recyclerview",
                  },
                  "side",
                ),
                block("gridSetNumColumns", "grid", 2),
              ]),
              viewEvent("RecyclerView", "side", "onBindCustomView", [
                otherBlock(
                  { opCode: "setRecyclerViewLayoutParams", type: " ", spec: "%m.lp %m.lp" },
                  "WRAP_CONTENT",
                  "WRAP_CONTENT",
                ),
              ]),
            ],
          },
        },
      },
    );

    expect(places).toMatchObject({
      side: [0, 0, 100, 30],
      "side/2/dot": [25, 5, 10, 20],
      "side/3/dot": [45, 5, 10, 20],
      "grid/2/dot": [55, 35, 10, 20],
      "grid/3/dot": [5, 65, 10, 20],
    });
  });

  it("shows an included layout with the size that the include gives it", () => {
    const include = (inject: string) =>
      place(
        [view("LinearLayout", "note", { convert: "include", inject }), box("after", 10, 10)],
        note,
      );

    expect(include("")).toEqual({
      note: [0, 0, 100, 200],
      dot: [5, 5, 10, 20],
      after: [0, 200, 10, 10],
    });
    expect(
      include('android:layout_width="match_parent"\nandroid:layout_height="50dp"'),
    ).toMatchObject({ note: [0, 0, 100, 50], after: [0, 50, 10, 10] });
  });

  it("takes the place of an included layout from the include, and the rest from the layout", () => {
    const include = view("LinearLayout", "bar", {
      convert: "include",
      inject:
        'android:layout_width="60dp"\nandroid:layout_height="wrap_content"\nandroid:minHeight="9dp"',
    });
    const places = place([include, box("after", 10, 10)], {
      customViews: ["bar"],
      layouts: { "bar.xml": [box("icon", 24, 24)] },
      rootLayouts: {
        "bar.xml": { className: "androidx.appcompat.widget.Toolbar", attributes: {} },
      },
    });

    expect(places).toEqual({
      bar: [0, 0, 60, 56],
      icon: [16, 16, 24, 24],
      after: [0, 56, 10, 10],
    });
  });

  it("stops at layouts that show themselves", () => {
    const places = place([view("ListView", "list", { width: MATCH_PARENT, customView: "note" })], {
      customViews: ["note"],
      layouts: {
        "note.xml": [view("ListView", "list", { width: MATCH_PARENT, customView: "note" })],
      },
    });

    expect(Object.keys(places)).toHaveLength(1 + 3 + 9 + 27);
  });
});
