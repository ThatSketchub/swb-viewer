/** Chips: small rounded labels that people can switch on, remove or press. */
import { fade } from "../resources/colors";
import type { CssColor, Shape } from "../types";
import type { WidgetInput } from "../widget";
import { attribute, colorAttribute, flagAttribute, sizeAttribute, styleName } from "./attributes";
import { drawableAttribute } from "./background";
import { CENTER_LEFT, type Area } from "./box";
import { icon } from "./icons";
import { borderInside, rectangle } from "./shapes";
import type { SideIcon } from "./side-icons";
import { isChecked, isEnabled } from "./states";
import { textLookOf } from "./text-look";
import { textWidget } from "./text-widget";
import { themeOf, type WidgetTheme } from "./theme";

interface ChipStyle {
  isMaterial3: boolean;
  isElevated: boolean;
  /** One of several chips of which people choose one. */
  isChoice: boolean;
  /** From the edge to the icon, or to the text when there is no icon. */
  start: number;
  textStart: number;
  textEnd: number;
  end: number;
  iconSize: number;
  hasIcon: boolean;
  hasCloseIcon: boolean;
}

const HEIGHT = 32;
/** A chip is small, but it takes the room of a finger. */
const TOUCH_HEIGHT = 48;
const CLOSE_ICON = 18;

function styleOf(input: WidgetInput): ChipStyle {
  const name = styleName(input);
  const { design } = themeOf(input.context);
  const isMaterial3 =
    name.includes("Material3") || (design === "material3" && !name.includes("MaterialComponents"));
  const style: ChipStyle = {
    isMaterial3,
    isElevated: name.includes("Elevated"),
    isChoice: name.includes("Choice"),
    start: isMaterial3 ? 8 : 4,
    textStart: 8,
    textEnd: isMaterial3 ? 8 : 6,
    end: isMaterial3 ? 8 : 6,
    iconSize: isMaterial3 ? 18 : 24,
    hasIcon: !/Choice|Filter|Suggestion/.test(name),
    hasCloseIcon: /Entry|Input/.test(name),
  };
  if (isMaterial3 && /Filter|Suggestion/.test(name)) return { ...style, textEnd: 6, end: 10 };
  if (isMaterial3 && name.includes("Input")) return { ...style, start: 4, end: 4, iconSize: 24 };
  return style;
}

/** A `Chip` of Material Components. */
export const chip = textWidget((input) => {
  const theme = themeOf(input.context);
  const style = styleOf(input);
  const icons = chipIcon(input, style);
  const hasCloseIcon =
    flagAttribute(input, "app:closeIconVisible", "app:closeIconEnabled") ?? style.hasCloseIcon;
  const color = textColor(input, theme, style);
  const look = textLookOf(input, {
    size: 14,
    color,
    weight: style.isMaterial3 ? 500 : 400,
    letterSpacing: style.isMaterial3 ? 0.007 : 0.018,
    placement: CENTER_LEFT,
    isSingleLine: true,
    hasFontPadding: false,
  });
  return {
    look,
    padding: {
      left: style.start + (icons.length > 0 ? 0 : style.textStart),
      top: 0,
      right: style.textEnd + style.end + (hasCloseIcon ? CLOSE_ICON + 4 : 0),
      bottom: 0,
    },
    icons,
    minimum: { width: 0, height: TOUCH_HEIGHT },
    decoration: (width, height) => {
      const wanted = sizeAttribute(input, "app:chipMinHeight") ?? HEIGHT;
      const visible = Math.min(wanted, height);
      const area = { x: 0, y: (height - visible) / 2, width, height: visible };
      const cross = { x: width - style.end - CLOSE_ICON, y: (height - CLOSE_ICON) / 2 };
      return [
        ...drawShape(input, theme, style, area),
        ...(hasCloseIcon ? [icon("cross", cross.x, cross.y, CLOSE_ICON, look.color)] : []),
      ];
    },
  };
});

/** A chip that is switched on shows a tick in the place of its icon, when it has a picture for it. */
function chipIcon(input: WidgetInput, style: ChipStyle): SideIcon[] {
  const isTicked = isChecked(input) && attribute(input, "app:checkedIcon") !== null;
  const prefix = isTicked ? "app:checkedIcon" : "app:chipIcon";
  const isVisible = flagAttribute(input, `${prefix}Visible`) ?? (isTicked || style.hasIcon);
  const drawable = isVisible && drawableAttribute(input, prefix);
  if (!drawable) return [];
  const size = sizeAttribute(input, "app:chipIconSize") ?? style.iconSize;
  return [
    {
      side: "left",
      drawable,
      width: size,
      height: size,
      gap: style.textStart,
      tint: colorAttribute(input, `${prefix}Tint`),
    },
  ];
}

function textColor(input: WidgetInput, theme: WidgetTheme, style: ChipStyle): CssColor {
  const onSurface = theme.color("colorOnSurface");
  if (!isEnabled(input)) return fade(onSurface, style.isMaterial3 ? 0.38 : 0.33);
  if (!style.isMaterial3) {
    const isChosen = style.isChoice && isChecked(input);
    return isChosen ? theme.color("colorPrimary") : fade(onSurface, 0.87);
  }
  if (isChecked(input)) return theme.color("colorOnSecondaryContainer");
  return styleName(input).includes("Assist") ? onSurface : theme.color("colorOnSurfaceVariant");
}

function drawShape(input: WidgetInput, theme: WidgetTheme, style: ChipStyle, area: Area): Shape[] {
  const { isMaterial3, isElevated } = style;
  const corner = sizeAttribute(input, "app:chipCornerRadius") ?? (isMaterial3 ? 8 : Infinity);
  const radius = Math.min(corner, area.height / 2, area.width / 2);
  const fill =
    colorAttribute(input, "app:chipBackgroundColor") ?? standardFill(input, theme, style);
  const shape = rectangle(area, { radius, fill, ...(isElevated && { elevation: 1 }) });

  const hasLine = isMaterial3 && !isElevated && !isChecked(input);
  const lineWidth = sizeAttribute(input, "app:chipStrokeWidth") ?? (hasLine ? 1 : 0);
  const lineColor = colorAttribute(input, "app:chipStrokeColor") ?? theme.color("colorOutline");
  return lineWidth > 0 ? [shape, borderInside(area, radius, lineWidth, lineColor)] : [shape];
}

function standardFill(
  input: WidgetInput,
  theme: WidgetTheme,
  { isMaterial3, isElevated, isChoice }: ChipStyle,
): CssColor {
  if (!isMaterial3) {
    if (isChoice && isChecked(input)) return fade(theme.color("colorPrimary"), 0.24);
    return fade(theme.color("colorOnSurface"), isChecked(input) ? 0.18 : 0.1);
  }
  if (isChecked(input)) return theme.color("colorSecondaryContainer");
  return theme.color(isElevated ? "colorSurfaceContainerLow" : "colorSurface");
}
