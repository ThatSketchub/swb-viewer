/** The buttons of Android and AppCompat. Apps with a newer theme show a Material button instead. */
import type { Shape } from "../types";
import type { Insets, WidgetInput } from "../widget";
import { attribute, colorAttribute } from "./attributes";
import { chosenBackground, drawChosenBackground, elevationOf } from "./background";
import { areaInside, CENTER, paddingOf } from "./box";
import { materialButtonParts } from "./material-button";
import { rectangle } from "./shapes";
import { sideIconsOf } from "./side-icons";
import { fadeWhenDisabled, isChecked, isEnabled } from "./states";
import { textLookOf } from "./text-look";
import { textWidget, type TextParts } from "./text-widget";
import { themeOf } from "./theme";

const TEXT_SIZE = 14;
const SMALLEST_BUTTON = { width: 88, height: 48 };

/** The free room around the visible part of a button. A finger can touch it there as well. */
const AROUND_BUTTON: Insets = { left: 4, top: 6, right: 4, bottom: 6 };
const INSIDE_BUTTON: Insets = { left: 12, top: 10, right: 12, bottom: 10 };
const ELEVATION = 2;

/** A `Button`, in the design of the theme. */
export const button = textWidget((input) =>
  themeOf(input.context).design === "classic" ? classicButton(input) : materialButtonParts(input),
);

function classicButton(input: WidgetInput): TextParts {
  const theme = themeOf(input.context);
  const ownBackground = chosenBackground(input);
  return {
    look: textLookOf(input, {
      size: TEXT_SIZE,
      color: fadeWhenDisabled(input, theme.color("textColorPrimary")),
      weight: 500,
      isCapitals: true,
      placement: CENTER,
    }),
    padding: ownBackground ? paddingOf(input) : paddingOf(input, INSIDE_BUTTON),
    icons: sideIconsOf(input),
    minimum: SMALLEST_BUTTON,
    decoration: (width, height) =>
      ownBackground
        ? drawChosenBackground(input, width, height, shadowOf(input))
        : [standardButton(input, width, height)],
  };
}

/** The gray, slightly rounded rectangle of a button that nobody gave a background. */
export function standardButton(input: WidgetInput, width: number, height: number): Shape {
  const color =
    colorAttribute(input, "android:backgroundTint", "app:backgroundTint") ??
    themeOf(input.context).color("colorButtonNormal");
  return rectangle(areaInside(width, height, AROUND_BUTTON), {
    radius: 2,
    fill: fadeWhenDisabled(input, color),
    elevation: shadowOf(input),
  });
}

/** Android raises buttons that can be used, whatever elevation they have themselves. */
function shadowOf(input: WidgetInput): number {
  if (!isEnabled(input)) return 0;
  return attribute(input, "android:stateListAnimator") === "@null" ? elevationOf(input) : ELEVATION;
}

/**
 * A button with a line at the bottom that lights up while it is on. It says whether it is on, and
 * never shows the text that other buttons have.
 */
export const toggleButton = textWidget((input) => {
  const isOn = isChecked(input);
  const text = attribute(input, isOn ? "android:textOn" : "android:textOff");
  const attributes = new Map(input.attributes).set("android:text", text ?? (isOn ? "On" : "Off"));
  const parts = classicButton({ ...input, attributes });
  const theme = themeOf(input.context);
  const color = theme.color(isOn ? "colorControlActivated" : "colorControlNormal");
  return {
    ...parts,
    decoration(width, height) {
      const line = { x: 4, y: height - 8, width: Math.max(0, width - 8), height: 2 };
      const shapes = parts.decoration?.(width, height) ?? [];
      return chosenBackground(input) ? shapes : [...shapes, rectangle(line, { fill: color })];
    },
  };
});
