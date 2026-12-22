/** The round button that floats above a screen, and its wide form with a text. */
import { fade } from "../resources/colors";
import { drawableName } from "../resources/references";
import type { CssColor, PreviewImage, Shape } from "../types";
import type { Widget, WidgetInput } from "../widget";
import { attribute, colorAttribute, sizeAttribute, styleName } from "./attributes";
import { CENTER, CENTER_LEFT, fit, paddingOf } from "./box";
import { buttonIcon } from "./material-button";
import { rectangle } from "./shapes";
import { isEnabled } from "./states";
import { textLookOf } from "./text-look";
import { textWidget } from "./text-widget";
import { themeOf, type ThemeColor } from "./theme";

const NORMAL_SIZE = 56;
const MINI_SIZE = 40;
const ICON_SIZE = 24;
const ELEVATION = 6;

/** The color of the button and of what is on it. `null` leaves the icon in its own colors. */
type Colors = readonly [fill: ThemeColor, content: ThemeColor | null];

function colorsOf(input: WidgetInput): Colors {
  if (themeOf(input.context).design !== "material3") return ["colorSecondary", "colorOnSecondary"];
  const style = styleName(input);
  if (style.includes("Secondary")) return ["colorSecondaryContainer", "colorOnSecondaryContainer"];
  if (style.includes("Tertiary")) return ["colorTertiaryContainer", "colorOnTertiaryContainer"];
  if (style.includes("Surface")) return ["colorSurfaceContainerHigh", "colorPrimary"];
  return ["colorPrimaryContainer", "colorOnPrimaryContainer"];
}

/** The round button that floats above a screen. */
export const floatingButton: Widget = {
  measure(input, width, height) {
    const size = sizeOf(input);
    const side = Math.min(fit(size, width), fit(size, height));
    return { width: fit(side, width), height: fit(side, height) };
  },
  draw(input, width, height) {
    const theme = themeOf(input.context);
    const side = Math.min(width, height);
    // In the most common theme, the button has the accent color and leaves its icon alone.
    const [fill, content]: Colors =
      theme.design === "classic" ? ["colorAccent", null] : colorsOf(input);
    const shape = rectangle(
      { x: 0, y: 0, width: side, height: side },
      {
        radius: theme.design === "material3" ? Math.min(16, side / 2) : side / 2,
        fill: fillOf(input, theme.color(fill)),
        elevation: elevationOf(input),
      },
    );
    return [shape, ...drawIcon(input, side, content && theme.color(content))];
  },
};

function sizeOf(input: WidgetInput): number {
  const custom = sizeAttribute(input, "app:fabCustomSize");
  if (custom !== null && custom > 0) return custom;
  return attribute(input, "app:fabSize") === "mini" ? MINI_SIZE : NORMAL_SIZE;
}

function fillOf(input: WidgetInput, standard: CssColor): CssColor {
  const chosen = colorAttribute(input, "app:backgroundTint", "android:backgroundTint");
  if (chosen) return chosen;
  return isEnabled(input) ? standard : fade(themeOf(input.context).color("colorOnSurface"), 0.12);
}

function elevationOf(input: WidgetInput): number {
  if (!isEnabled(input)) return 0;
  return sizeAttribute(input, "app:elevation", "android:elevation") ?? ELEVATION;
}

/** The icon becomes as large as it can inside a square in the middle of the button. */
function drawIcon(input: WidgetInput, side: number, tint: CssColor | null): Shape[] {
  const image = iconOf(input);
  if (!image) return [];
  const largest = sizeAttribute(input, "app:maxImageSize") ?? ICON_SIZE;
  const scale = Math.min(largest / image.width, largest / image.height);
  const [width, height] = [image.width * scale, image.height * scale];
  const color = colorAttribute(input, "app:tint", "android:tint") ?? tint;
  return [
    {
      kind: "image",
      name: image.name,
      x: (side - width) / 2,
      y: (side - height) / 2,
      width,
      height,
      ...(color && { tint: color }),
    },
  ];
}

function iconOf(input: WidgetInput): PreviewImage | null {
  const typed = drawableName(attribute(input, "app:srcCompat", "android:src") ?? "");
  const name = typed ?? input.view.image.resName;
  const image = name === "" ? null : input.context.image(name);
  return image && image.width > 0 && image.height > 0 ? image : null;
}

/** A floating button with a text. */
export const extendedFloatingButton = textWidget((input) => {
  const theme = themeOf(input.context);
  const isMaterial3 = theme.design === "material3";
  const [fill, content] = colorsOf(input);
  const contentColor = isEnabled(input)
    ? theme.color(content ?? "colorOnSecondary")
    : fade(theme.color("colorOnSurface"), 0.38);
  const look = textLookOf(input, {
    size: 14,
    color: contentColor,
    weight: 500,
    isCapitals: !isMaterial3,
    letterSpacing: isMaterial3 ? 0.007 : 0.089,
    placement: isMaterial3 ? CENTER : CENTER_LEFT,
    isSingleLine: true,
  });
  const inside = isMaterial3
    ? { left: 16, top: 8, right: 20, bottom: 8 }
    : { left: 12, top: 12, right: 20, bottom: 12 };
  return {
    look,
    padding: paddingOf(input, inside),
    icons: buttonIcon(input, { iconSize: ICON_SIZE, iconGap: 12 }, look.color),
    minimum: { width: 120, height: isMaterial3 ? NORMAL_SIZE : 48 },
    maximumWidth: 320,
    decoration: (width, height) => [
      rectangle(
        { x: 0, y: 0, width, height },
        {
          radius: Math.min(isMaterial3 ? 16 : height / 2, height / 2, width / 2),
          fill: fillOf(input, theme.color(fill)),
          elevation: elevationOf(input),
        },
      ),
    ],
  };
});
