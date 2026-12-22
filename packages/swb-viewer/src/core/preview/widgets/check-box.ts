/** Check boxes and radio buttons: a mark with a text beside it. */
import { drawDrawable, drawableSize } from "../resources/drawable-shapes";
import type { Drawable } from "../resources/drawables";
import type { CssColor, Shape } from "../types";
import type { Size, Widget, WidgetInput } from "../widget";
import { attribute, colorAttribute } from "./attributes";
import { drawableOf, drawChosenBackground } from "./background";
import { CENTER_LEFT, offsetIn, paddingOf } from "./box";
import { icon } from "./icons";
import { circle, rectangle, ring } from "./shapes";
import { fadeWhenDisabled, isChecked } from "./states";
import { textLookOf } from "./text-look";
import { textWidget } from "./text-widget";
import { themeOf } from "./theme";

type DrawMark = (x: number, y: number, isOn: boolean, color: CssColor, inside: CssColor) => Shape[];

const MARK: Size = { width: 32, height: 32 };
const TOUCH_SIZE = 48;

/** A box with a tick, in front of its text. */
export const checkBox = markedText(drawCheckBox);

/** A ring with a dot, in front of its text. */
export const radioButton = markedText(drawRadioButton);

function markedText(drawMark: DrawMark): Widget {
  return textWidget((input) => {
    const theme = themeOf(input.context);
    const mark = ownMark(input);
    const size = mark ? drawableSize(mark) : MARK;
    const padding = paddingOf(input);
    const look = textLookOf(input, {
      size: 14,
      color: fadeWhenDisabled(
        input,
        theme.design === "classic" ? "#000000" : theme.color("colorOnSurface"),
      ),
      placement: CENTER_LEFT,
    });
    const smallest = theme.design === "classic" ? size : { width: TOUCH_SIZE, height: TOUCH_SIZE };
    return {
      look,
      padding: { ...padding, left: padding.left + size.width },
      minimum: smallest,
      decoration: (width, height) => {
        // The mark stands at the left edge, whatever padding the view has.
        const y = offsetIn(height, size.height, look.placement.vertical);
        const shapes = mark
          ? drawDrawable(mark, { x: 0, y, ...size })
          : drawMark(0, y, isChecked(input), markColor(input), theme.color("colorSurface"));
        return [...drawChosenBackground(input, width, height), ...shapes];
      },
    };
  });
}

/** The mark that the author drew. `null` for the standard one. */
function ownMark(input: WidgetInput): Drawable | null {
  const value = attribute(input, "android:button", "app:buttonCompat");
  if (value === "@null") return { kind: "layers", layers: [] };
  return value ? drawableOf(input, value) : null;
}

function markColor(input: WidgetInput): CssColor {
  const theme = themeOf(input.context);
  const tint = colorAttribute(input, "android:buttonTint", "app:buttonTint");
  if (theme.design === "material3") {
    const standard = isChecked(input) ? "colorPrimary" : "colorOnSurfaceVariant";
    return fadeWhenDisabled(input, tint ?? theme.color(standard));
  }
  const standard = isChecked(input) ? "colorControlActivated" : "colorControlNormal";
  return fadeWhenDisabled(input, tint ?? theme.color(standard));
}

/** A square of 18 with round corners, in the middle of the mark's room. */
function drawCheckBox(x: number, y: number, isOn: boolean, color: CssColor, inside: CssColor) {
  const box = { x: x + 7, y: y + 7, width: 18, height: 18 };
  if (isOn)
    return [rectangle(box, { radius: 2, fill: color }), icon("tick", x + 7, y + 7, 18, inside)];
  const line = { x: box.x + 1, y: box.y + 1, width: 16, height: 16 };
  return [rectangle(line, { radius: 1, stroke: color, strokeWidth: 2 })];
}

function drawRadioButton(x: number, y: number, isOn: boolean, color: CssColor) {
  const [middleX, middleY] = [x + 16, y + 16];
  const line = ring(middleX, middleY, 9, 2, color);
  return isOn ? [line, circle(middleX, middleY, 5, color)] : [line];
}
