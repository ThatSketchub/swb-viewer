import { describe, expect, it } from "vitest";
import { buildProject } from "../../../../test/support/build-project";
import {
  Gravity,
  view,
  WRAP_CONTENT,
  type ViewProperties,
} from "../../../../test/support/build-swb";
import { readExtraAttributes } from "../resources/attributes";
import { readResources } from "../resources/resources";
import { parseGravity } from "./gravity";
import { MATCH_PARENT, readSettings, type ViewSettings } from "./settings";

/** What the engine knows about a view in a LinearLayout. */
function settingsOf(properties: ViewProperties): ViewSettings {
  const project = buildProject({
    files: {
      "data/files/resource/values/dimens.xml": `<resources><dimen name="side">7dp</dimen></resources>`,
    },
    layouts: {
      "main.xml": [view("LinearLayout", "parent", {}, [view("LinearLayout", "child", properties)])],
    },
  });
  const child = project.layouts["main.xml"]!.views[0]!.children[0]!;
  return readSettings(child, readExtraAttributes(child), readResources(project));
}

const sides = (left: number, top: number, right: number, bottom: number) => ({
  left,
  top,
  right,
  bottom,
});

describe("readSettings", () => {
  it("takes the settings of the view", () => {
    const settings = settingsOf({
      width: 30,
      height: WRAP_CONTENT,
      weight: 2,
      gravity: Gravity.right,
      layoutGravity: Gravity.bottom,
      marginLeft: 1,
      marginBottom: 4,
      padding: 5,
      alpha: 0.5,
    });

    expect(settings).toMatchObject({
      width: 30,
      height: WRAP_CONTENT,
      weight: 2,
      gravity: Gravity.right,
      layoutGravity: Gravity.bottom,
      margin: sides(1, 0, 0, 4),
      padding: sides(5, 5, 5, 5),
      maxWidth: Infinity,
      visibility: "visible",
      look: { opacity: 0.5, scaleX: 1, rotation: 0 },
    });
  });

  it("lets the attributes of the author win", () => {
    const settings = settingsOf({
      width: 30,
      height: 30,
      alpha: 0.5,
      padding: 5,
      inject: `android:layout_width="match_parent" android:layout_height="@dimen/side"
        android:alpha="0.8" android:orientation="vertical" android:layout_gravity="end|center_vertical"
        android:layout_weight="1.5" android:padding="@dimen/side" android:elevation="3dp"`,
    });

    expect(settings).toMatchObject({
      width: MATCH_PARENT,
      height: 7,
      weight: 1.5,
      orientation: "vertical",
      layoutGravity: Gravity.right | Gravity.centerVertical,
      padding: sides(7, 7, 7, 7),
      elevation: 3,
      look: { opacity: 0.8 },
    });
  });

  it("reads an attribute with a space behind the colon of its name", () => {
    const inject = 'android: elevation="1dp"\nandroid:  translationZ="2dp" android:minWidth="9dp"';

    expect(settingsOf({ inject })).toMatchObject({ elevation: 3, minWidth: 9 });
  });

  it.each([
    [
      "one attribute for all sides wins",
      'android:layout_margin="3dp" android:layout_marginTop="9dp"',
      sides(3, 3, 3, 3),
    ],
    [
      "the start is on the left",
      'android:layout_marginStart="3dp" android:layout_marginEnd="4dp"',
      sides(3, 2, 4, 2),
    ],
    [
      "one attribute can stand for two sides",
      'android:layout_marginHorizontal="3dp"',
      sides(3, 2, 3, 2),
    ],
    ["a margin can be negative", 'android:layout_marginTop="-6dp"', sides(1, -6, 1, 2)],
  ])("knows the ways to write a margin: %s", (_, inject, margin) => {
    const own = { marginLeft: 1, marginTop: 2, marginRight: 1, marginBottom: 2 };

    expect(settingsOf({ ...own, inject }).margin).toEqual(margin);
  });

  it("forgets a setting that the author took out", () => {
    const inject = 'tools:replace="android:padding,android:alpha" tools:ignore="x"';

    expect(settingsOf({ padding: 5, alpha: 0.5, inject })).toMatchObject({
      padding: sides(0, 0, 0, 0),
      look: { opacity: 1 },
    });
  });

  it("reads gravities by name", () => {
    expect(parseGravity("center")).toBe(17);
    expect(parseGravity(" Bottom | end ")).toBe(Gravity.bottom | Gravity.right);
    expect(parseGravity("nowhere")).toBe(0);
  });
});
