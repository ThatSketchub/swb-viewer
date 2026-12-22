/** Lines with a handle that people can move. */
import { drawDrawable, drawableSize } from "../resources/drawable-shapes";
import type { Drawable } from "../resources/drawables";
import { fade } from "../resources/colors";
import type { CssColor, Shape } from "../types";
import type { Insets, Size, Widget, WidgetInput } from "../widget";
import { attribute, colorAttribute, numberAttribute, sizeAttribute } from "./attributes";
import { drawableAttribute, drawChosenBackground } from "./background";
import { areaInside, evenPadding, fit, paddingOf, type Area } from "./box";
import { drawOwnBar, fractionOf, middleLine, portion, startOf } from "./progress";
import { circle, rectangle } from "./shapes";
import { fadeWhenDisabled, isEnabled } from "./states";
import { themeOf } from "./theme";

/** The room at both ends, so that the handle also fits there. */
const SEEK_BAR_PADDING: Insets = evenPadding(16, 0);
const SEEK_BAR: Size = { width: 8, height: 18 };
const HANDLE_RADIUS = 6;
const TRACK_HEIGHT = 2;
/** A line of the author that has no height of its own gets this much. */
const LINE_HEIGHT = 16;

/** The seek bar of Android and AppCompat. */
export const seekBar: Widget = {
  measure(input, width, height) {
    const { left, top, right, bottom } = paddingOf(input, SEEK_BAR_PADDING);
    const thumb = drawableAttribute(input, "android:thumb");
    const thumbHeight = thumb ? drawableSize(thumb).height : SEEK_BAR.height;
    return {
      width: fit(SEEK_BAR.width + left + right, width),
      height: fit(Math.max(thumbHeight, lineHeight(input)) + top + bottom, height),
    };
  },
  draw(input, width, height) {
    const area = areaInside(width, height, paddingOf(input, SEEK_BAR_PADDING));
    const part = fractionOf(input);
    return [
      ...drawChosenBackground(input, width, height),
      ...drawSeekTrack(input, area, part),
      ...drawSeekHandle(input, area, part),
    ];
  },
};

/** The line of a seek bar can be higher than its handle. */
function lineHeight(input: WidgetInput): number {
  const own = drawableAttribute(input, "android:progressDrawable");
  const wanted = own ? Math.min(drawableSize(own).height, highestLine(input, own)) : 0;
  return Math.max(sizeAttribute(input, "android:minHeight") ?? 0, wanted);
}

/** The largest height that the author typed is one for the line, and not for the whole view. */
function highestLine(input: WidgetInput, line: Drawable): number {
  const typed = sizeAttribute(input, "android:maxHeight");
  return typed ?? Math.max(LINE_HEIGHT, drawableSize(line).height);
}

function drawSeekTrack(input: WidgetInput, area: Area, part: number): Shape[] {
  const own = drawableAttribute(input, "android:progressDrawable");
  if (own) {
    return drawOwnBar(input, own, middleLine(area, highestLine(input, own)));
  }
  const theme = themeOf(input.context);
  const line = middleLine(area, TRACK_HEIGHT);
  const behind =
    colorAttribute(input, "android:progressBackgroundTint") ?? theme.color("colorControlNormal");
  const done =
    colorAttribute(input, "android:progressTint") ?? theme.color("colorControlActivated");
  return [
    rectangle(line, { fill: fade(behind, theme.disabledOpacity) }),
    ...startOf(line, part, fadeWhenDisabled(input, done)),
  ];
}

function drawSeekHandle(input: WidgetInput, area: Area, part: number): Shape[] {
  const x = area.x + area.width * part;
  const y = area.y + area.height / 2;
  if (attribute(input, "android:thumb") === "@null") return [];
  const own = drawableAttribute(input, "android:thumb");
  if (own) {
    const { width, height } = drawableSize(own);
    return drawDrawable(own, { x: x - width / 2, y: y - height / 2, width, height });
  }
  const color =
    colorAttribute(input, "android:thumbTint") ??
    themeOf(input.context).color("colorControlActivated");
  return [circle(x, y, HANDLE_RADIUS, fadeWhenDisabled(input, color))];
}

const SMALLEST_SLIDER = 48;
/** The narrow handle of Material 3, which is higher than the round one of Material 2. */
const THICK_HANDLE_HEIGHT = 44;
const THIN_HANDLE_RADIUS = 10;

/** The sliders of Material Components, with one handle or with two. */
export const slider = sliderWidget(1);
export const rangeSlider = sliderWidget(2);

function sliderWidget(handles: 1 | 2): Widget {
  return {
    measure: (input, width, height) => {
      const { top, bottom } = paddingOf(input);
      const handle = isMaterial3(input) ? THICK_HANDLE_HEIGHT : thinHandleRadius(input) * 2;
      return {
        width: width.mode === "unlimited" ? 200 : width.size,
        height: fit(Math.max(SMALLEST_SLIDER, handle + top + bottom), height),
      };
    },
    draw(input, width, height) {
      const area = areaInside(width, height, paddingOf(input));
      const parts = handles === 1 ? [0, valuePart(input)] : [0, 1];
      const draw = isMaterial3(input) ? drawThickSlider : drawThinSlider;
      return [...drawChosenBackground(input, width, height), ...draw(input, area, parts, handles)];
    },
  };
}

function isMaterial3({ context }: WidgetInput): boolean {
  return themeOf(context).design === "material3";
}

function thinHandleRadius(input: WidgetInput): number {
  return sizeAttribute(input, "app:thumbRadius") ?? THIN_HANDLE_RADIUS;
}

function valuePart(input: WidgetInput): number {
  const from = numberAttribute(input, "android:valueFrom") ?? 0;
  const to = numberAttribute(input, "android:valueTo") ?? 1;
  return portion(numberAttribute(input, "android:value") ?? from, from, to);
}

interface SliderColors {
  active: CssColor;
  inactive: CssColor;
  handle: CssColor;
}

function sliderColors(input: WidgetInput, inactive: CssColor): SliderColors {
  const { color } = themeOf(input.context);
  const standard = isEnabled(input) ? color("colorPrimary") : fade(color("colorOnSurface"), 0.32);
  return {
    active: colorAttribute(input, "app:trackColorActive", "app:trackColor") ?? standard,
    inactive: colorAttribute(input, "app:trackColorInactive", "app:trackColor") ?? inactive,
    handle: colorAttribute(input, "app:thumbColor") ?? standard,
  };
}

/** Material 2: a thin line with round handles. The line starts one handle away from the edge. */
function drawThinSlider(input: WidgetInput, area: Area, parts: number[], handles: number): Shape[] {
  const primary = themeOf(input.context).color("colorPrimary");
  const { active, inactive, handle } = sliderColors(input, fade(primary, 0.24));
  const radius = thinHandleRadius(input);
  const line = middleLine({ ...area, x: area.x + 16, width: Math.max(0, area.width - 32) }, 4);
  const at = (part: number) => line.x + line.width * part;
  const [from = 0, to = 0] = parts;
  const y = line.y + line.height / 2;
  return [
    rectangle(line, { fill: inactive, radius: line.height / 2 }),
    ...(to > from
      ? [rectangle({ ...line, x: at(from), width: at(to) - at(from) }, { fill: active, radius: 2 })]
      : []),
    ...parts.slice(-handles).map((part) => ({
      ...circle(at(part), y, radius, handle),
      elevation: 1,
    })),
  ];
}

/** Material 3: a thick line in pieces, with narrow handles in the gaps. */
function drawThickSlider(
  input: WidgetInput,
  area: Area,
  parts: number[],
  handles: number,
): Shape[] {
  const secondary = themeOf(input.context).color("colorSecondaryContainer");
  const { active, inactive, handle } = sliderColors(input, secondary);
  const line = middleLine({ ...area, x: area.x + 16, width: Math.max(0, area.width - 32) }, 16);
  const at = (part: number) => line.x + line.width * part;
  const [from = 0, to = 0] = parts;
  const gap = 8;
  const piece = (left: number, right: number, fill: CssColor) =>
    right - left > 1
      ? [
          rectangle(
            { ...line, x: left, width: right - left },
            { fill, radius: Math.min(8, (right - left) / 2) },
          ),
        ]
      : [];
  const isRange = handles === 2;
  const handleArea = middleLine(area, THICK_HANDLE_HEIGHT);
  return [
    ...(isRange ? piece(line.x, at(from) - gap, inactive) : []),
    ...piece(isRange ? at(from) + gap : line.x, at(to) - gap, active),
    ...piece(at(to) + gap, line.x + line.width, inactive),
    ...parts
      .slice(-handles)
      .map((part) =>
        rectangle({ ...handleArea, x: at(part) - 2, width: 4 }, { fill: handle, radius: 2 }),
      ),
  ];
}
