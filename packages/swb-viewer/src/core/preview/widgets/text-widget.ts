/** Makes widgets whose size depends on their text: text views, buttons, check boxes and so on. */
import type { Shape } from "../types";
import type { Insets, Limit, Size, Widget, WidgetInput } from "../widget";
import { sizeAttribute } from "./attributes";
import { addInsets, areaInside, fit, minimumSize, offsetIn, type Area } from "./box";
import { drawSideIcons, roomForIcons, type SideIcon } from "./side-icons";
import { drawLines, heightOf, layOut, naturalWidth, topOf } from "./text-lines";
import { MOST_LINES, type TextLook } from "./text-look";

/** What a widget with a text is made of. */
export interface TextParts {
  look: TextLook;
  /** The room around the text and its icons. */
  padding: Insets;
  icons?: readonly SideIcon[];
  minimum?: Size;
  maximumWidth?: number;
  /** Everything but the text and its icons. It is drawn below them. */
  decoration?(width: number, height: number): Shape[];
}

/** Makes a widget out of a text, the pictures beside it and what is behind it. */
export function textWidget(partsOf: (input: WidgetInput) => TextParts): Widget {
  return {
    measure: (input, width, height) => measureParts(input, partsOf(input), width, height),
    draw(input, width, height) {
      const parts = partsOf(input);
      const { layout, area } = placeText(input, parts, width, height);
      const icons = parts.icons ?? [];
      return [
        ...(parts.decoration?.(width, height) ?? []),
        ...drawSideIcons(
          icons,
          areaInside(width, height, parts.padding),
          textPlace(parts, layout, area),
        ),
        ...drawLines(layout, parts.look, area, height),
      ];
    },
    baseline(input, width, height) {
      const parts = partsOf(input);
      const { layout, area } = placeText(input, parts, width, height);
      return topOf(layout, parts.look, area) + (layout.lines[0]?.baseline ?? 0);
    },
  };
}

function measureParts(input: WidgetInput, parts: TextParts, width: Limit, height: Limit): Size {
  const { look, padding, icons = [], maximumWidth = Infinity } = parts;
  const { measurer } = input.context;
  const iconRoom = roomForIcons(icons);
  const taken = addInsets(padding, iconRoom);
  const minimum = minimumSize(input, parts.minimum);
  // The view is large enough for the text and for the hint below it.
  const texts = look.coveredHint
    ? [look, { ...look, text: look.coveredHint, maxLines: MOST_LINES }]
    : [look];

  const wantedWidth = () => {
    const widestIcon = Math.max(0, ...icons.map((icon) => (isBeside(icon) ? 0 : icon.width)));
    const content = Math.max(widestIcon, ...texts.map((text) => naturalWidth(text, measurer)));
    const largest = sizeAttribute(input, "android:maxWidth") ?? maximumWidth;
    return Math.max(Math.min(content + taken.left + taken.right, largest), minimum.width);
  };
  const finalWidth = width.mode === "exactly" ? width.size : fit(wantedWidth(), width);
  if (height.mode === "exactly") return { width: finalWidth, height: height.size };

  const room = Math.max(0, finalWidth - taken.left - taken.right);
  const highestIcon = Math.max(0, ...icons.map((icon) => (isBeside(icon) ? icon.height : 0)));
  const textHeights = texts.map((text) => heightOf(layOut(text, measurer, room), text));
  const content = Math.max(highestIcon, ...textHeights) + taken.top + taken.bottom;
  const largest = sizeAttribute(input, "android:maxHeight") ?? Infinity;
  const wantedHeight = Math.max(Math.min(content, largest), minimum.height);
  return { width: finalWidth, height: fit(wantedHeight, height) };
}

function isBeside({ side }: SideIcon): boolean {
  return side === "left" || side === "right";
}

function placeText(input: WidgetInput, parts: TextParts, width: number, height: number) {
  const padding = addInsets(parts.padding, roomForIcons(parts.icons ?? []));
  const area = areaInside(width, height, padding);
  return { layout: layOut(parts.look, input.context.measurer, area.width), area };
}

/** What the text covers of the area that it may use. */
function textPlace({ look }: TextParts, layout: ReturnType<typeof layOut>, area: Area): Area {
  const width = Math.min(layout.width, area.width);
  return {
    x: area.x + offsetIn(area.width, width, look.placement.horizontal),
    y: topOf(layout, look, area),
    width,
    height: layout.height,
  };
}
