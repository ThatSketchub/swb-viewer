/** The pictures that stand beside the text of a view, such as `android:drawableLeft`. */
import type { CssColor, Shape } from "../types";
import type { Insets, WidgetInput } from "../widget";
import { drawDrawable, drawableSize } from "../resources/drawable-shapes";
import type { Drawable } from "../resources/drawables";
import { colorAttribute, lengthAttribute } from "./attributes";
import { drawableAttribute } from "./background";
import { NO_PADDING, type Area } from "./box";
import { tintShapes } from "./shapes";

/** A picture beside the text, and how it stands there. */
export interface SideIcon {
  side: keyof Insets;
  drawable: Drawable;
  width: number;
  height: number;
  /** The distance to the text. */
  gap: number;
  tint?: CssColor | null;
  /** The icon follows the text and does not stay at the edge of the view. */
  staysAtText?: boolean;
}

const ATTRIBUTES: Record<keyof Insets, string[]> = {
  left: [
    "android:drawableStart",
    "app:drawableStartCompat",
    "android:drawableLeft",
    "app:drawableLeftCompat",
  ],
  top: ["android:drawableTop", "app:drawableTopCompat"],
  right: [
    "android:drawableEnd",
    "app:drawableEndCompat",
    "android:drawableRight",
    "app:drawableRightCompat",
  ],
  bottom: ["android:drawableBottom", "app:drawableBottomCompat"],
};

/** The pictures that the author put beside the text of a view. */
export function sideIconsOf(input: WidgetInput): SideIcon[] {
  const gap = lengthAttribute(input, "android:drawablePadding") ?? 0;
  const tint = colorAttribute(input, "android:drawableTint", "app:drawableTint");
  const sides: (keyof Insets)[] = ["left", "top", "right", "bottom"];
  return sides.flatMap((side) => {
    const drawable = drawableAttribute(input, ...ATTRIBUTES[side]);
    if (!drawable) return [];
    const size = drawableSize(drawable);
    // Android leaves out a drawable that has no size, such as a color.
    return size.width > 0 && size.height > 0 ? [{ side, drawable, ...size, gap, tint }] : [];
  });
}

/** The room that the icons take away from the text. */
export function roomForIcons(icons: readonly SideIcon[]): Insets {
  const room = { ...NO_PADDING };
  for (const { side, width, height, gap } of icons) {
    room[side] = gap + (side === "left" || side === "right" ? width : height);
  }
  return room;
}

/**
 * `area` is the part of the view inside its padding, and `text` is what the text covers. Icons
 * stand in the middle of their side.
 */
export function drawSideIcons(icons: readonly SideIcon[], area: Area, text: Area): Shape[] {
  return icons.flatMap((icon) => {
    const { drawable, width, height, tint } = icon;
    const shapes = drawDrawable(drawable, { ...placeOf(icon, area, text), width, height });
    return tint ? tintShapes(shapes, tint) : shapes;
  });
}

function placeOf(icon: SideIcon, area: Area, text: Area): { x: number; y: number } {
  const { side, width, height, gap, staysAtText } = icon;
  const middle = { x: area.x + (area.width - width) / 2, y: area.y + (area.height - height) / 2 };
  switch (side) {
    case "left":
      return { x: staysAtText ? text.x - gap - width : area.x, y: middle.y };
    case "right": {
      const atText = text.x + text.width + gap;
      return { x: staysAtText ? atText : area.x + area.width - width, y: middle.y };
    }
    case "top":
      return { x: middle.x, y: staysAtText ? text.y - gap - height : area.y };
    case "bottom":
      return { x: middle.x, y: area.y + area.height - height };
  }
}
