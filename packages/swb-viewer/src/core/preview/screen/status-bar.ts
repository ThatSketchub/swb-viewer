/** The bar of the phone with the time and the battery, at the very top of a screen. */
import { isLight } from "../resources/colors";
import type { CssColor, PreviewContext, Shape } from "../types";
import { layoutText } from "../../text/layout";

/** In dp. */
export const STATUS_BAR_HEIGHT = 24;

const TIME = "12:00";
const TEXT_SIZE = 13;
const SIDE = 16;
const ICON_SIZE = 16;
const ICON_GAP = 4;

/** Each icon fits into a square of 24 by 24. They stand next to each other from left to right. */
const ICONS = [
  // How strong the wireless network is
  "M12 20L2 8C8 3.5 16 3.5 22 8Z",
  // How strong the mobile network is
  "M21 4V20H5Z",
  // The battery
  "M10 2.5H14V4.5H17V21.5H7V4.5H10Z",
];

/** Draws the bar in this color, with a time and with signs that can be seen on it. */
export function drawStatusBar(
  width: number,
  color: CssColor,
  { measurer }: PreviewContext,
): Shape[] {
  // Android shows dark icons on a light bar, if the app remembers to ask for it.
  const content = isLight(color) ? "#000000b3" : "#ffffff";
  const style = { size: TEXT_SIZE, weight: 500 } as const;
  const text = layoutText({ text: TIME, style, measurer, maxWidth: Infinity });
  const iconY = (STATUS_BAR_HEIGHT - ICON_SIZE) / 2;
  const icons = ICONS.map((d, index): Shape => {
    const iconsAfter = ICONS.length - index;
    const x = width - SIDE - iconsAfter * ICON_SIZE - (iconsAfter - 1) * ICON_GAP;
    return { kind: "path", d, x, y: iconY, scale: ICON_SIZE / 24, fill: content };
  });
  return [
    { kind: "rect", x: 0, y: 0, width, height: STATUS_BAR_HEIGHT, fill: color },
    {
      kind: "text",
      text: TIME,
      x: SIDE,
      y: (STATUS_BAR_HEIGHT - text.height) / 2 + text.lines[0]!.baseline,
      ...style,
      color: content,
    },
    ...icons,
  ];
}
