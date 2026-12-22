/** A field to search in. It is only an icon until somebody opens it. */
import type { Shape } from "../types";
import type { Limit, Size, Widget, WidgetInput } from "../widget";
import { attribute, flagAttribute, sizeAttribute } from "./attributes";
import { drawChosenBackground } from "./background";
import { CENTER_LEFT, fit } from "./box";
import { icon } from "./icons";
import { drawLabel } from "./label";
import { rectangle } from "./shapes";
import { themeOf } from "./theme";

const HEIGHT = 48;
const OPEN_WIDTH = 320;
const ICON_SIZE = 24;

function isOpen(input: WidgetInput): boolean {
  return flagAttribute(input, "android:iconifiedByDefault", "app:iconifiedByDefault") === false;
}

/** A search field, which is only an icon until somebody opens it. */
export const searchView: Widget = {
  measure(input: WidgetInput, width: Limit, height: Limit): Size {
    const widest = sizeAttribute(input, "android:maxWidth") ?? OPEN_WIDTH;
    return { width: fit(isOpen(input) ? widest : HEIGHT, width), height: fit(HEIGHT, height) };
  },
  draw(input, width, height) {
    const { color } = themeOf(input.context);
    const y = (height - ICON_SIZE) / 2;
    const magnifier = (x: number): Shape =>
      icon("search", x, y, ICON_SIZE, color("textColorSecondary"));
    const background = drawChosenBackground(input, width, height);
    // The icon of a closed field stands at the end of the view.
    if (!isOpen(input)) return [...background, magnifier(width - HEIGHT / 2 - ICON_SIZE / 2)];

    const hint = attribute(input, "android:queryHint", "app:queryHint") ?? "";
    const text = { x: 48, y: 0, width: Math.max(0, width - 64), height };
    const line = { x: 44, y: height - 9, width: Math.max(0, width - 52), height: 1 };
    const style = { size: 18, color: color("textColorHint"), placement: CENTER_LEFT };
    return [
      ...background,
      magnifier(12),
      rectangle(line, { fill: color("colorControlNormal") }),
      ...drawLabel(input.context, input.context.text(hint), text, style),
    ];
  },
};
