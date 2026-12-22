/** Whether a view is switched on and can be used. */
import { fade } from "../resources/colors";
import type { CssColor } from "../types";
import type { WidgetInput } from "../widget";
import { flagAttribute } from "./attributes";
import { themeOf } from "./theme";

/** Whether people can use the view. */
export function isEnabled(input: WidgetInput): boolean {
  return flagAttribute(input, "android:enabled") ?? input.view.enabled;
}

/** Whether a box or a switch is on. */
export function isChecked(input: WidgetInput): boolean {
  return flagAttribute(input, "android:checked") ?? input.view.checked;
}

/** A view that is switched off shows its own colors only faintly. */
export function fadeWhenDisabled(input: WidgetInput, color: CssColor): CssColor {
  return isEnabled(input) ? color : fade(color, themeOf(input.context).disabledOpacity);
}
