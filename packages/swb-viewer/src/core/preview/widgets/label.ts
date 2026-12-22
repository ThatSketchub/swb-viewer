/** Texts that belong to a widget itself, such as the days of a calendar or the names of tabs. */
import type { FontWeight } from "../../text/measure";
import type { CssColor, PreviewContext, Shape } from "../types";
import { CENTER, type Area, type Placement } from "./box";
import { themeFont } from "./text-font";
import { drawLines, layOut, naturalWidth } from "./text-lines";
import type { TextLook } from "./text-look";

/** How a text looks that belongs to a widget. */
export interface LabelStyle {
  size: number;
  color: CssColor;
  weight?: FontWeight;
  /** In the middle when left out. */
  placement?: Placement;
  /** In dp. */
  letterSpacing?: number;
  maxLines?: number;
}

function labelLook(context: PreviewContext, text: string, style: LabelStyle): TextLook {
  const { size, color, weight = 400, maxLines = 1, letterSpacing = 0 } = style;
  const font = themeFont(context);
  return {
    text,
    coveredHint: "",
    style: { size, weight, family: font.family },
    font,
    color,
    letterSpacing,
    placement: style.placement ?? CENTER,
    wraps: maxLines > 1,
    hasEllipsis: true,
    isEditable: false,
    isBalanced: false,
    minLines: 1,
    maxLines,
    hasFontPadding: true,
    lineSpacing: { extra: 0, factor: 1 },
  };
}

/** Writes a text into an area. What does not fit ends with `…`. */
export function drawLabel(
  context: PreviewContext,
  text: string,
  area: Area,
  style: LabelStyle,
): Shape[] {
  const look = labelLook(context, text, style);
  return drawLines(layOut(look, context.measurer, area.width), look, area);
}

/** The width of a text on one line. */
export function labelWidth(context: PreviewContext, text: string, style: LabelStyle): number {
  return naturalWidth(labelLook(context, text, style), context.measurer);
}
