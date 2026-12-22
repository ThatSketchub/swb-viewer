/** Buttons from other libraries that authors often add to an app. */
import { drawableSize } from "../resources/drawable-shapes";
import type { Shape } from "../types";
import type { WidgetInput } from "../widget";
import { attribute, colorAttribute, lengthAttribute, sizeAttribute } from "./attributes";
import { drawableAttribute } from "./background";
import { addInsets, areaInside, CENTER, evenPadding, paddingOf, type Area } from "./box";
import { drawLabel } from "./label";
import { borderInside, rectangle } from "./shapes";
import type { SideIcon } from "./side-icons";
import { isEnabled } from "./states";
import { STANDARD_FONT } from "./text-font";
import { textLookOf } from "./text-look";
import { textWidget } from "./text-widget";

const SIGN_IN_STYLE = { size: 14, weight: 700 } as const;

/**
 * The button to sign in with a Google account. It has a letter in place of the logo. The library
 * puts its own button inside the view, so only the padding of the author changes its look.
 */
export const signInButton = textWidget((input) => {
  const isDark = attribute(input, "app:colorScheme") === "dark";
  const size = attribute(input, "app:buttonSize") ?? "standard";
  const isIconOnly = size === "icon_only";
  const text = size === "wide" ? "Sign in with Google" : "Sign in";
  const color = isDark ? "#ffffff" : "#00000090";
  const around = paddingOf(input);
  const inside = isIconOnly ? evenPadding(24, 0) : { left: 54, top: 0, right: 14, bottom: 0 };
  return {
    look: {
      ...textLookOf(input, { ...SIGN_IN_STYLE, color, placement: CENTER, isSingleLine: true }),
      text: isIconOnly ? "" : text,
      color,
      style: SIGN_IN_STYLE,
      font: STANDARD_FONT,
      letterSpacing: 0,
    },
    padding: addInsets(around, inside),
    minimum: { width: 48, height: around.top + 48 + around.bottom },
    decoration: (width, height) =>
      drawSignIn(input, areaInside(width, height, addInsets(around, evenPadding(4))), isDark),
  };
});

function drawSignIn(input: WidgetInput, area: Area, isDark: boolean): Shape[] {
  const fill = isDark ? "#4285f4" : "#ffffff";
  const letter = { size: 20, weight: 700, color: isDark ? "#ffffff" : "#4285f4" } as const;
  return [
    rectangle(area, { radius: 2, fill, elevation: isEnabled(input) ? 1 : 0 }),
    ...drawLabel(input.context, "G", { ...area, x: area.x + 9, width: 22 }, letter),
  ];
}

/** A button from the library "ThemedToggleButtonGroup". Its attributes start with `toggle_`. */
export const themedButton = textWidget((input) => {
  const color = colorAttribute(input, "app:toggle_textColor") ?? "#5e6266";
  const text = input.context.text(attribute(input, "app:toggle_text") ?? "");
  const size = sizeAttribute(input, "app:toggle_textSize") ?? 15;
  const look = textLookOf(input, { size, color, placement: CENTER });
  return {
    look: { ...look, text, color, style: { size, family: look.style.family } },
    padding: evenPadding(16, 0),
    icons: toggleIcon(input),
    minimum: { width: 0, height: 42 },
    decoration: (width, height) => {
      const area = { x: 0, y: 0, width, height };
      const corner = sizeAttribute(input, "app:toggle_btnCornerRadius") ?? 21;
      const radius = Math.min(corner, width / 2, height / 2);
      const fill = colorAttribute(input, "app:toggle_backgroundColor") ?? "#ebebeb";
      const lineWidth = sizeAttribute(input, "app:toggle_borderWidth") ?? 0;
      const lineColor = colorAttribute(input, "app:toggle_borderColor");
      return [
        rectangle(area, { radius, fill }),
        ...(lineWidth > 0 && lineColor ? [borderInside(area, radius, lineWidth, lineColor)] : []),
      ];
    },
  };
});

function toggleIcon(input: WidgetInput): SideIcon[] {
  const drawable = drawableAttribute(input, "app:toggle_icon");
  if (!drawable) return [];
  const isAbove = attribute(input, "app:toggle_iconGravity")?.includes("top") ?? false;
  return [
    {
      side: isAbove ? "top" : "left",
      drawable,
      ...drawableSize(drawable),
      gap: lengthAttribute(input, "app:toggle_iconPadding") ?? 8,
      tint: colorAttribute(input, "app:toggle_iconColor"),
      staysAtText: true,
    },
  ];
}
