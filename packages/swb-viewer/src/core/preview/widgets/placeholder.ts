/** Views whose content only exists in a running app: web pages, maps, videos, ads and so on. */
import type { PreviewContext, Shape } from "../types";
import type { Limit, Size, Widget, WidgetInput } from "../widget";
import { attribute, sizeAttribute } from "./attributes";
import { chosenBackground, drawChosenBackground } from "./background";
import { fill, fit, type Area } from "./box";
import { simpleClassName } from "./class-name";
import { iconInMiddle, type IconName } from "./icons";
import { drawLabel } from "./label";
import { borderInside, rectangle } from "./shapes";

/** Gray, and light enough to look right on a light and on a dark screen. */
const FILL = "#80808024";
const LINE = "#80808059";
const CONTENT = "#7a7a7a";

const ICON_SIZE = 32;
const LABEL_SIZE = 12;
const LABEL_HEIGHT = 20;

/** Used where a view may be as high as it likes. */
const STANDARD_HEIGHT = 240;

type Measure = (input: WidgetInput, width: Limit, height: Limit) => Size;

/** A box with an icon and a name. It takes all the room it is offered, unless `measure` says so. */
export function placeholder(
  icon: IconName,
  measure: Measure = takeAll,
  nameOf: (input: WidgetInput) => string = ({ view }) => simpleClassName(view),
): Widget {
  return {
    measure,
    draw: (input, width, height) => {
      const area = { x: 0, y: 0, width, height };
      return [
        ...drawChosenBackground(input, width, height),
        ...drawPlaceholder(
          input.context,
          area,
          icon,
          nameOf(input),
          chosenBackground(input) !== null,
        ),
      ];
    },
  };
}

/** Draws a gray area with a sign and a name. */
export function drawPlaceholder(
  context: PreviewContext,
  area: Area,
  icon: IconName,
  name: string,
  hasBackground = false,
): Shape[] {
  if (area.width < 1 || area.height < 1) return [];
  const { x, y, width, height } = area;
  const box = [
    ...(hasBackground ? [] : [rectangle(area, { fill: FILL })]),
    borderInside(area, 0, 1, LINE),
  ];
  const iconSize = Math.min(ICON_SIZE, width * 0.8, height * 0.8);
  const hasLabel = name !== "" && height >= iconSize + LABEL_HEIGHT + 8 && width >= 40;
  if (!hasLabel) return [...box, iconInMiddle(icon, area, iconSize, CONTENT)];

  const top = y + (height - iconSize - LABEL_HEIGHT) / 2;
  const iconArea = { x, y: top, width, height: iconSize };
  const labelArea = { x: x + 4, y: top + iconSize, width: width - 8, height: LABEL_HEIGHT };
  const style = { size: LABEL_SIZE, color: CONTENT };
  return [
    ...box,
    iconInMiddle(icon, iconArea, iconSize, CONTENT),
    ...drawLabel(context, name, labelArea, style),
  ];
}

/** Makes a view as large as it may be. */
export function takeAll(_input: WidgetInput, width: Limit, height: Limit): Size {
  return { width: fill(width, STANDARD_HEIGHT), height: fill(height, STANDARD_HEIGHT) };
}

/** A player for videos from the web keeps the shape of a wide screen. */
export function wideScreen(_input: WidgetInput, width: Limit, height: Limit): Size {
  const finalWidth = fill(width, 320);
  return { width: finalWidth, height: fit((finalWidth * 9) / 16, height) };
}

const AD_SIZES: ReadonlyMap<string, Size> = new Map([
  ["BANNER", { width: 320, height: 50 }],
  ["LARGE_BANNER", { width: 320, height: 100 }],
  ["MEDIUM_RECTANGLE", { width: 300, height: 250 }],
  ["FULL_BANNER", { width: 468, height: 60 }],
  ["LEADERBOARD", { width: 728, height: 90 }],
]);

/** The other sizes, such as `SMART_BANNER`, are as wide as the screen. */
export function adSize(input: WidgetInput, width: Limit, height: Limit): Size {
  const name = attribute(input, "app:adSize", "ads:adSize") ?? input.view.adSize;
  const size = AD_SIZES.get(name.toUpperCase()) ?? { width: fill(width, 320), height: 50 };
  return { width: fit(size.width, width), height: fit(size.height, height) };
}

/** A small view from a library that this viewer does not know. */
export function smallBox(input: WidgetInput, width: Limit, height: Limit): Size {
  const smallest = {
    width: sizeAttribute(input, "android:minWidth") ?? 0,
    height: sizeAttribute(input, "android:minHeight") ?? 0,
  };
  return {
    width: fit(Math.max(120, smallest.width), width),
    height: fit(Math.max(72, smallest.height), height),
  };
}
