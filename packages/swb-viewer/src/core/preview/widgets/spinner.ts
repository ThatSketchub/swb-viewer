/** A list that is closed and only shows the item that is chosen. */
import type { Shape } from "../types";
import type { Insets, Widget, WidgetInput } from "../widget";
import { colorAttribute } from "./attributes";
import { chosenBackground, drawChosenBackground } from "./background";
import {
  addInsets,
  areaInside,
  backgroundPadding,
  CENTER_LEFT,
  evenPadding,
  paddingOf,
  sizeAround,
} from "./box";
import { icon } from "./icons";
import { drawLabel, labelWidth, type LabelStyle } from "./label";
import { themeOf } from "./theme";

const HEIGHT = 48;
/** The room at the end of a spinner, where the arrow stands. */
const ARROW_ROOM: Insets = { left: 0, top: 0, right: 48, bottom: 0 };
const ARROW_SIZE = 24;
const ARROW_DISTANCE = 12;
const ITEM_PADDING = 8;
const FIRST_ITEM = "Item 1";

/** A closed spinner shows its first item. */
export const spinner: Widget = {
  measure(input, width, height) {
    const item = {
      width: labelWidth(input.context, FIRST_ITEM, spinnerStyle(input)) + ITEM_PADDING * 2,
      height: HEIGHT,
    };
    const smallest = { width: 0, height: HEIGHT };
    const size = sizeAround(input, item, spinnerPadding(input), width, height, smallest);
    if (width.mode !== "atMost") return size;
    // Below a limit, the item gets the room beside the arrow, whatever the author's padding is.
    const { left, right } = chosenBackground(input) ? backgroundPadding(input) : ARROW_ROOM;
    return {
      ...size,
      width: Math.min(width.size, Math.max(size.width, left + item.width + right)),
    };
  },
  baseline(input, width, height) {
    const label = drawItem(input, width, height)[0];
    return label?.kind === "text" ? label.y : null;
  },
  draw(input, width, height) {
    const color =
      colorAttribute(input, "android:backgroundTint", "app:backgroundTint") ??
      themeOf(input.context).color("colorControlNormal");
    const arrow = { x: width - ARROW_DISTANCE - ARROW_SIZE, y: (height - ARROW_SIZE) / 2 };
    return [
      ...drawChosenBackground(input, width, height),
      ...(chosenBackground(input) ? [] : [icon("caret", arrow.x, arrow.y, ARROW_SIZE, color)]),
      ...drawItem(input, width, height),
    ];
  },
};

function drawItem(input: WidgetInput, width: number, height: number): Shape[] {
  const padding = addInsets(spinnerPadding(input), evenPadding(ITEM_PADDING, 0));
  const area = areaInside(width, height, padding);
  return drawLabel(input.context, FIRST_ITEM, area, spinnerStyle(input));
}

/** The arrow belongs to the background, so a spinner with another background has none. */
function spinnerPadding(input: WidgetInput): Insets {
  return chosenBackground(input) ? paddingOf(input) : paddingOf(input, ARROW_ROOM);
}

function spinnerStyle(input: WidgetInput): LabelStyle {
  const color = themeOf(input.context).color("textColorPrimary");
  return { size: 16, color, placement: CENTER_LEFT };
}
