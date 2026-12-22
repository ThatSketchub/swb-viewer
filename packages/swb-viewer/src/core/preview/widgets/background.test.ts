import { expect, test } from "vitest";
import { buildProject } from "../../../../test/support/build-project";
import { view, type ViewProperties } from "../../../../test/support/build-swb";
import type { TextMeasurer } from "../../text/measure";
import { readExtraAttributes } from "../resources/attributes";
import { createPreviewContext } from "../resources/resources";
import { drawChosenBackground } from "./background";

const measurer: TextMeasurer = { advance: () => 0, ink: () => 0 };

/** The colors of what lies behind a view. */
function fillsOf(properties: ViewProperties) {
  const project = buildProject({
    info: { colors: { primary: 0x336699 } },
    layouts: { "main.xml": [view("LinearLayout", "it", properties)] },
  });
  const node = project.layouts["main.xml"]!.views[0]!;
  const attributes = readExtraAttributes(node).all;
  const input = { view: node, attributes, context: createPreviewContext(project, measurer) };
  return drawChosenBackground(input, 100, 50).map((shape) => "fill" in shape && shape.fill);
}

const WHITE = -1;

test("an attribute that the author typed counts before the saved background", () => {
  const properties = { backgroundColor: WHITE, inject: 'android:background="#ff0000"' };

  expect(fillsOf({ backgroundColor: WHITE })).toEqual(["#ffffff"]);
  expect(fillsOf(properties)).toEqual(["#ff0000"]);
});

test("a drawable of the theme can stand in the place of the color", () => {
  const withName = (backgroundResColor: string) =>
    fillsOf({ backgroundColor: WHITE, backgroundResColor });

  expect(withName("?attr/colorPrimary")).toEqual(["#336699"]);
  expect(withName("?attr/selectableItemBackgroundBorderless")).toEqual([]);
});
