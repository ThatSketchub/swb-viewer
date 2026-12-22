/** The buttons of the Material Components library, in the looks of Material 2 and Material 3. */
import { drawDrawable, drawableSize } from "../resources/drawable-shapes";
import { fade, isInvisible } from "../resources/colors";
import type { CssColor, Shape } from "../types";
import type { Insets, Size, WidgetInput } from "../widget";
import { attribute, colorAttribute, lengthAttribute, sizeAttribute, styleName } from "./attributes";
import { chosenBackground, drawableAttribute, savedBackgroundColor } from "./background";
import { addInsets, areaInside, CENTER, evenPadding, paddingOf } from "./box";
import { simpleClassName } from "./class-name";
import { borderInside, rectangle, tintShapes } from "./shapes";
import type { SideIcon } from "./side-icons";
import { isEnabled } from "./states";
import { textLookOf } from "./text-look";
import { textWidget, type TextParts } from "./text-widget";
import { themeOf, type ThemeColor } from "./theme";

type Variant = "filled" | "outlined" | "text" | "tonal" | "elevated" | "icon";

interface ButtonStyle {
  /** `null` for a button that shows what is behind it. */
  fill: ThemeColor | null;
  content: ThemeColor;
  outline: ThemeColor | null;
  outlineOpacity: number;
  /** The free room around the visible part. */
  around: Insets;
  inside: Insets;
  corner: number;
  elevation: number;
  minimum: Size;
  iconSize: number | null;
  iconGap: number;
  isMaterial3: boolean;
}

/** Larger than any button is high, so that both ends are half a circle. */
const PILL = 1_000;
const LARGEST_WIDTH = 320;

const MATERIAL_2: ButtonStyle = {
  fill: "colorPrimary",
  content: "colorOnPrimary",
  outline: null,
  outlineOpacity: 0.12,
  around: evenPadding(0, 6),
  inside: evenPadding(16, 4),
  corner: 4,
  elevation: 2,
  minimum: { width: 88, height: 48 },
  iconSize: null,
  iconGap: 8,
  isMaterial3: false,
};

const MATERIAL_3: ButtonStyle = {
  ...MATERIAL_2,
  outlineOpacity: 1,
  around: evenPadding(0, 4),
  inside: evenPadding(24, 6),
  corner: PILL,
  elevation: 0,
  iconSize: 18,
  isMaterial3: true,
};

const NO_FILL = { fill: null, content: "colorPrimary", elevation: 0, iconGap: 4 } as const;
const TONAL = { fill: "colorSecondaryContainer", content: "colorOnSecondaryContainer" } as const;

const VARIANTS_OF_MATERIAL_2: Record<Variant, Partial<ButtonStyle>> = {
  filled: {},
  outlined: { ...NO_FILL, outline: "colorOnSurface" },
  text: { ...NO_FILL, inside: evenPadding(8, 4) },
  tonal: TONAL,
  elevated: {},
  icon: { ...NO_FILL, inside: evenPadding(12), minimum: { width: 48, height: 48 }, iconGap: 0 },
};

const VARIANTS_OF_MATERIAL_3: Record<Variant, Partial<ButtonStyle>> = {
  filled: {},
  outlined: { ...NO_FILL, outline: "colorOutline" },
  text: { ...NO_FILL, inside: evenPadding(12, 6) },
  tonal: TONAL,
  elevated: { fill: "colorSurfaceContainerLow", content: "colorPrimary", elevation: 1 },
  icon: {
    ...NO_FILL,
    content: "colorOnSurfaceVariant",
    around: evenPadding(4),
    inside: evenPadding(10),
    minimum: { width: 20, height: 48 },
    iconSize: 20,
    iconGap: 0,
  },
};

function buttonStyle(input: WidgetInput): ButtonStyle {
  const name = styleName(input);
  const isMaterial3 =
    name.includes("Material3") ||
    (themeOf(input.context).design === "material3" && !name.includes("MaterialComponents"));
  const variant = variantOf(name);
  const style: ButtonStyle = isMaterial3
    ? { ...MATERIAL_3, ...VARIANTS_OF_MATERIAL_3[variant] }
    : { ...MATERIAL_2, ...VARIANTS_OF_MATERIAL_2[variant] };

  if (variant === "icon") return { ...style, ...iconButtonColors(name) };
  if (name.includes("Unelevated")) style.elevation = 0;
  // The styles for buttons with an icon have less room at the side where the icon is.
  if (name.endsWith(".Icon")) return { ...style, inside: insideWithIcon(style, variant) };
  return style;
}

function variantOf(styleName: string): Variant {
  if (/IconButton|IconOnly/.test(styleName)) return "icon";
  if (/Outlined/.test(styleName)) return "outlined";
  if (/TextButton/.test(styleName)) return "text";
  if (/Tonal/.test(styleName)) return "tonal";
  return /Elevated/.test(styleName) ? "elevated" : "filled";
}

function iconButtonColors(styleName: string): Partial<ButtonStyle> {
  if (styleName.includes("Tonal")) return TONAL;
  if (styleName.includes("Filled")) return { fill: "colorPrimary", content: "colorOnPrimary" };
  return styleName.includes("Outlined") ? { outline: "colorOutline" } : {};
}

function insideWithIcon({ inside, isMaterial3 }: ButtonStyle, variant: Variant): Insets {
  if (variant === "text") return isMaterial3 ? { ...inside, right: 16 } : inside;
  return { ...inside, left: isMaterial3 ? 16 : 12 };
}

/** A button of Material Components. */
export const materialButton = textWidget(materialButtonParts);

/** The parts of a Material button. A plain `Button` looks like it in the newer themes. */
export function materialButtonParts(input: WidgetInput): TextParts {
  const theme = themeOf(input.context);
  const style = buttonStyle(input);
  const content = isEnabled(input)
    ? theme.color(style.content)
    : fade(theme.color("colorOnSurface"), 0.38);
  const look = textLookOf(input, {
    size: 14,
    color: content,
    weight: 500,
    isCapitals: !style.isMaterial3,
    letterSpacing: style.isMaterial3 ? 0.007 : 0.089,
    placement: CENTER,
  });
  return {
    look,
    padding: addInsets(paddingOf(input, style.inside), style.around),
    icons: buttonIcon(input, style, look.color),
    minimum: style.minimum,
    maximumWidth: LARGEST_WIDTH,
    decoration: (width, height) => drawButton(input, style, width, height),
  };
}

function drawButton(
  input: WidgetInput,
  style: ButtonStyle,
  width: number,
  height: number,
): Shape[] {
  const fill = fillOf(input, style);
  const background = isButtonBackground(input) ? null : chosenBackground(input);
  if (background) {
    // A background from the author replaces the shape of the button, but not its color.
    const shapes = drawDrawable(background, { x: 0, y: 0, width, height });
    return attribute(input, "app:backgroundTint") === "@null" ? shapes : tintShapes(shapes, fill);
  }

  const area = areaInside(width, height, style.around);
  const corner = Math.min(
    sizeAttribute(input, "app:cornerRadius") ?? style.corner,
    area.width / 2,
    area.height / 2,
  );
  const elevation = sizeAttribute(input, "app:elevation", "android:elevation") ?? style.elevation;
  const shape = rectangle(area, {
    radius: corner,
    fill,
    ...(isEnabled(input) && !isInvisible(fill) && elevation > 0 && { elevation }),
  });
  const outline = outlineOf(input, style);
  return outline ? [shape, borderInside(area, corner, outline.width, outline.color)] : [shape];
}

/** Only for the class with exactly this name, the app turns the background color into a tint. */
function isButtonBackground({ view, attributes }: WidgetInput): boolean {
  const hasPicture =
    view.layout.backgroundResource !== null || attributes.has("android:background");
  return simpleClassName(view) === "MaterialButton" && !hasPicture;
}

function fillOf(input: WidgetInput, style: ButtonStyle): CssColor {
  const theme = themeOf(input.context);
  const saved = isButtonBackground(input) ? savedBackgroundColor(input) : null;
  const chosen = colorAttribute(input, "app:backgroundTint", "android:backgroundTint") ?? saved;
  if (chosen) return chosen;
  if (!style.fill) return "#00000000";
  return isEnabled(input) ? theme.color(style.fill) : fade(theme.color("colorOnSurface"), 0.12);
}

function outlineOf(
  input: WidgetInput,
  style: ButtonStyle,
): { width: number; color: CssColor } | null {
  const width = sizeAttribute(input, "app:strokeWidth") ?? (style.outline ? 1 : 0);
  const standard = style.outline
    ? fade(themeOf(input.context).color(style.outline), style.outlineOpacity)
    : null;
  const color = colorAttribute(input, "app:strokeColor") ?? standard;
  return width > 0 && color ? { width, color } : null;
}

/** The icon of `app:icon`. It stays at the edge, unless the author wants it beside the text. */
export function buttonIcon(
  input: WidgetInput,
  style: { iconSize: number | null; iconGap: number },
  color: CssColor,
): SideIcon[] {
  const drawable = drawableAttribute(input, "app:icon");
  if (!drawable) return [];
  const { width, height } = drawableSize(drawable);
  const size = sizeAttribute(input, "app:iconSize") ?? style.iconSize;
  const gravity = attribute(input, "app:iconGravity") ?? "start";
  const hasTint = attribute(input, "app:iconTint") !== "@null";
  return [
    {
      side: /end/i.test(gravity) ? "right" : /top/i.test(gravity) ? "top" : "left",
      drawable,
      width: size ?? width,
      height: size ?? height,
      gap: lengthAttribute(input, "app:iconPadding") ?? style.iconGap,
      tint: hasTint ? (colorAttribute(input, "app:iconTint") ?? color) : null,
      staysAtText: gravity.startsWith("text"),
    },
  ];
}
