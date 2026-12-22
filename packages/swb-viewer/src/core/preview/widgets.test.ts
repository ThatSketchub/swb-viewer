import { describe, expect, it } from "vitest";

import { buildProject } from "../../../test/support/build-project";
import { view, type SwbDescription, type ViewDescription } from "../../../test/support/build-swb";
import { isContainerType, viewClassName, ViewType } from "../tables/view-types";
import type { TextMeasurer } from "../text/measure";
import type { ViewNode } from "../types";
import { readExtraAttributes } from "./resources/attributes";
import { createPreviewContext } from "./resources/resources";
import type { Limit, WidgetInput } from "./widget";
import { listItemsOf, widgetFor } from "./widgets";

/** Every letter is half as wide as the text is high. */
const advance: TextMeasurer["advance"] = (text, { size }) => Array.from(text).length * size * 0.5;
const measurer: TextMeasurer = { advance, ink: advance };

/** What a widget gets for the only view of a small project. */
function inputFor(description: ViewDescription, app: SwbDescription = {}): WidgetInput {
  const project = buildProject({
    ...app,
    layouts: { ...app.layouts, "main.xml": [description] },
  });
  const node = project.layouts["main.xml"]!.views[0]!;
  const attributes = readExtraAttributes(node).all;
  return { view: node, attributes, context: createPreviewContext(project, measurer) };
}

function viewOfClass(convert: string, children: ViewDescription[] = []): ViewNode {
  return inputFor(
    view(children.length > 0 ? "LinearLayout" : "TextView", "it", { convert }, children),
  ).view;
}

/** Any type, also those that the test helper has no name for. */
function viewOfType(type: number): ViewNode {
  return { ...viewOfClass(""), type, className: viewClassName(type) };
}

describe("widgetFor", () => {
  it("has a widget for every type that cannot hold other views", () => {
    for (const [name, type] of Object.entries(ViewType)) {
      const hasWidget = widgetFor(viewOfType(type)) !== null;

      expect([name, hasWidget]).toEqual([name, !isContainerType(type)]);
    }
  });

  it("goes by the class that the author chose", () => {
    const chip = widgetFor(viewOfClass("com.google.android.material.chip.Chip"));

    expect(chip).toBe(widgetFor(viewOfClass("Chip")));
    expect(chip).not.toBe(widgetFor(viewOfType(ViewType.TextView)));
    expect(widgetFor(viewOfClass(" Edit Text"))).toBe(widgetFor(viewOfType(ViewType.EditText)));
  });

  it("knows many classes of other libraries by the end of their name", () => {
    const sameWidgets: [string, number][] = [
      ["com.example.TypewriterTextView", ViewType.TextView],
      ["com.example.RoundedImageView", ViewType.ImageView],
      ["com.example.StickyListView", ViewType.ListView],
      ["androidx.appcompat.widget.AppCompatCheckBox", ViewType.CheckBox],
      ["com.example.SmoothSeekBar", ViewType.SeekBar],
    ];
    for (const [name, type] of sameWidgets) {
      expect(widgetFor(viewOfClass(name)), name).toBe(widgetFor(viewOfType(type)));
    }
  });

  it("leaves views that hold others to the layout", () => {
    const names = [
      "androidx.constraintlayout.widget.ConstraintLayout",
      "androidx.core.widget.NestedScrollView",
      "com.google.android.material.chip.ChipGroup",
      "com.google.android.material.navigation.NavigationView",
      "androidx.appcompat.widget.Toolbar",
      "include",
    ];
    for (const name of names) expect(widgetFor(viewOfClass(name)), name).toBeNull();
  });

  it("falls back to the type of a view with an unknown class", () => {
    const image = inputFor(view("ImageView", "it", { convert: "com.example.Sparkles" })).view;

    expect(widgetFor(image)).toBe(widgetFor(viewOfType(ViewType.ImageView)));
  });

  it("draws an unknown container only when there is nothing in it", () => {
    const empty = inputFor(view("LinearLayout", "it", { convert: "com.example.Sparkles" }));
    const room: Limit = { mode: "atMost", size: 360 };

    expect(widgetFor(empty.view)?.measure(empty, room, room)).toEqual({ width: 120, height: 72 });
    expect(widgetFor(viewOfClass("com.example.Sparkles", [view("TextView", "inside")]))).toBeNull();
  });
});

describe("listItemsOf", () => {
  const app: SwbDescription = {
    customViews: ["row"],
    layouts: { "row.xml": [view("TextView", "name")] },
  };

  it("names the layout that the author made for the items", () => {
    const input = inputFor(view("ListView", "it", { customView: "row", dividerHeight: 2 }), app);

    expect(listItemsOf(input)).toMatchObject({ layout: "row.xml", columns: 1, rowGap: 2 });
  });

  it("does not name a layout that the project does not have", () => {
    for (const customView of ["", "none", "missing", "__proto__"]) {
      const input = inputFor(view("ListView", "it", { customView }), app);

      expect(listItemsOf(input)?.layout, customView).toBeNull();
    }
  });

  it("only answers for lists", () => {
    expect(listItemsOf(inputFor(view("GridView", "it")))).not.toBeNull();
    expect(listItemsOf(inputFor(view("Spinner", "it")))).toBeNull();
    expect(listItemsOf(inputFor(view("LinearLayout", "it")))).toBeNull();
  });
});

const CLASSES = `
  TextView DigitalClock TextClock Chronometer EditText AutoCompleteTextView Button ToggleButton
  MaterialButton SignInButton ThemedButton Chip FloatingActionButton ExtendedFloatingActionButton
  CheckBox RadioButton Switch SwitchMaterial MaterialSwitch ImageView ImageButton CircleImageView
  LottieAnimationView ProgressBar CircularProgressIndicator LinearProgressIndicator LoadingIndicator
  SeekBar Slider RangeSlider RatingBar ListView GridView RecyclerView Spinner ViewPager TabLayout
  TabItem BottomNavigationView SearchView CalendarView DatePicker TimePicker AnalogClock WebView
  MapView AdView VideoView YoutubePlayerView PatternLockView WaveSideBar OTPView BadgeView CodeView
  View Space Sparkles
`
  .trim()
  .split(/\s+/);

const DESIGNS: Record<string, SwbDescription> = {
  "without AppCompat": { libraries: { compat: { enabled: false } } },
  "with AppCompat": {},
  "with Material 2": { settings: { enable_bridgeless_themes: "true" } },
  "with Material 3": {
    libraries: { compat: { enabled: true, configurations: { material3: true } } },
  },
};

const LIMITS: Limit[] = [
  { mode: "atMost", size: 360 },
  { mode: "atMost", size: 7 },
  { mode: "exactly", size: 90 },
  { mode: "exactly", size: 0 },
  { mode: "unlimited" },
];

/** Values that nobody should type, but that a damaged project can have. */
const STRANGE_ATTRIBUTES = `
  android:padding="-40dp" android:textSize="0sp" android:max="0" android:numStars="-3"
  android:rating="1e99" android:numColumns="0" android:letterSpacing="-9"
  android:lineSpacingMultiplier="-1" android:valueFrom="2" android:valueTo="2"
  android:background="@drawable/missing" app:spanCount="1e9" app:cornerRadius="-8dp"
  app:strokeWidth="1e30dp" app:strokeColor="#f00" app:civ_border_width="1e9dp" app:dotCount="1e9"
  app:trackThickness="-3dp" app:indicatorSize="0dp" app:thumbRadius="-3dp"
  app:tabIndicatorHeight="-3dp"
`;

/** What a browser could not draw: a number that is none, or a size below zero. */
const BROKEN_SHAPE = /null|NaN|Infinity|"(?:width|height|radius|size|scale|strokeWidth)":-/;

function expectSizeWithin(size: number, limit: Limit, name: string): void {
  expect(Number.isFinite(size) && size >= 0, `${name}: ${size}`).toBe(true);
  if (limit.mode === "exactly") expect(size, name).toBe(limit.size);
  if (limit.mode === "atMost") expect(size, name).toBeLessThanOrEqual(limit.size);
}

describe.each(Object.entries(DESIGNS))("every widget in an app %s", (_, app) => {
  it.each([
    ["", "nothing"],
    [STRANGE_ATTRIBUTES, "strange values"],
  ])("keeps to the size that it may have, with $1 typed for it", (inject) => {
    for (const name of CLASSES) {
      const input = inputFor(
        view("TextView", "it", { convert: name, text: "A b\nc", inject }),
        app,
      );
      const widget = widgetFor(input.view)!;
      for (const width of LIMITS) {
        for (const height of LIMITS) {
          const size = widget.measure(input, width, height);

          expectSizeWithin(size.width, width, name);
          // Android never makes a view lower than the switch in it.
          if (/Switch/.test(name)) expect(size.height, name).toBeGreaterThanOrEqual(20);
          else expectSizeWithin(size.height, height, name);
          const shapes = widget.draw(input, size.width, size.height);
          expect(JSON.stringify(shapes), name).not.toMatch(BROKEN_SHAPE);
          const baseline = widget.baseline?.(input, size.width, size.height) ?? 0;
          expect(Number.isFinite(baseline), name).toBe(true);
        }
      }
    }
  });
});
