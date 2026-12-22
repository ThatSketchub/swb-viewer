/** Views that show how far something is: circles, lines and stars. */
import { drawDrawable, drawableSize } from "../resources/drawable-shapes";
import type { Drawable, DrawableLayer } from "../resources/drawables";
import { fade } from "../resources/colors";
import type { CssColor, Shape } from "../types";
import type { Limit, Size, Widget, WidgetInput } from "../widget";
import {
  attribute,
  colorAttribute,
  flagAttribute,
  numberAttribute,
  sizeAttribute,
} from "./attributes";
import { drawableAttribute, drawChosenBackground } from "./background";
import { areaInside, fit, minimumSize, paddingOf, type Area } from "./box";
import { icon } from "./icons";
import { arc, rectangle } from "./shapes";
import { themeOf } from "./theme";

/** How much is done, between 0 and 1. */
export function fractionOf(input: WidgetInput): number {
  const { view } = input;
  const done = numberAttribute(input, "android:progress", "app:progress") ?? view.progress;
  const most = numberAttribute(input, "android:max", "app:max") ?? view.max;
  const least = numberAttribute(input, "android:min") ?? 0;
  return portion(done, least, most);
}

/** How much a second value covers, such as the part of a video that is there already. */
function secondFractionOf(input: WidgetInput): number {
  const second = numberAttribute(input, "android:secondaryProgress") ?? 0;
  return portion(second, 0, numberAttribute(input, "android:max") ?? input.view.max);
}

/** Where a value lies between two others, between 0 and 1. */
export function portion(value: number, from: number, to: number): number {
  const part = (value - from) / (to - from);
  return Number.isFinite(part) ? Math.max(0, Math.min(1, part)) : 0;
}

/** A style such as `?android:progressBarStyleHorizontal`. */
function progressStyle(input: WidgetInput): string {
  return attribute(input, "style") ?? input.view.progressStyle;
}

interface RingLook {
  /** The size of the whole view. */
  size: number;
  /** From the middle to the middle of the line. */
  radius: number;
  lineWidth: number;
}

const MEDIUM_RING: RingLook = { size: 48, radius: 18, lineWidth: 4 };
const LARGE_RING: RingLook = { size: 76, radius: 29, lineWidth: 6 };
const SMALL_RING: RingLook = { size: 16, radius: 5.94, lineWidth: 2.125 };

/** The part of the circle that a turning ring shows. */
const TURNING_PART = 0.72;

const BAR: Size = { width: 48, height: 16 };
const BAR_HEIGHT = 4;

/** A turning ring, or a line that shows how much is done. */
export const progressBar: Widget = {
  measure(input, width, height) {
    const size = isBar(input) ? barSize(input) : squareOf(ringLook(input).size);
    return sizeWith(input, size, width, height);
  },
  draw(input, width, height) {
    const area = areaInside(width, height, paddingOf(input));
    return [
      ...drawChosenBackground(input, width, height),
      ...(isBar(input) ? drawBar(input, area) : drawTurningRing(input, ringLook(input), area)),
    ];
  },
};

function isBar(input: WidgetInput): boolean {
  return progressStyle(input).includes("Horizontal");
}

function ringLook(input: WidgetInput): RingLook {
  const style = progressStyle(input);
  if (style.includes("Large")) return LARGE_RING;
  return style.includes("Small") ? SMALL_RING : MEDIUM_RING;
}

function squareOf(size: number): Size {
  return { width: size, height: size };
}

/** The drawable of the bar has its own size, but it stays between the smallest and largest one. */
function barSize(input: WidgetInput): Size {
  const own = drawableAttribute(input, "android:progressDrawable");
  const wanted = own ? drawableSize(own).height : BAR.height;
  const largest = sizeAttribute(input, "android:maxHeight") ?? BAR.height;
  const smallest = sizeAttribute(input, "android:minHeight") ?? BAR.height;
  return { width: BAR.width, height: Math.max(Math.min(wanted, largest), smallest) };
}

function sizeWith(input: WidgetInput, content: Size, width: Limit, height: Limit): Size {
  const { left, top, right, bottom } = paddingOf(input);
  const smallest = minimumSize(input);
  return {
    width: fit(Math.max(content.width + left + right, smallest.width), width),
    height: fit(Math.max(content.height + top + bottom, smallest.height), height),
  };
}

/** The ring grows with its view and keeps its shape. */
function drawTurningRing(input: WidgetInput, look: RingLook, area: Area): Shape[] {
  const color =
    colorAttribute(input, "android:indeterminateTint", "app:SpinKit_Color") ??
    themeOf(input.context).color("colorControlActivated");
  return drawRing(area, look, TURNING_PART, color);
}

function drawRing(area: Area, look: RingLook, part: number, color: CssColor): Shape[] {
  const scale = Math.min(area.width, area.height) / look.size;
  if (scale <= 0 || part <= 0) return [];
  const middle = { x: area.x + area.width / 2, y: area.y + area.height / 2 };
  return [arc(middle.x, middle.y, look.radius * scale, part, look.lineWidth * scale, color)];
}

function drawBar(input: WidgetInput, area: Area): Shape[] {
  const own = drawableAttribute(input, "android:progressDrawable");
  const isTurning =
    flagAttribute(input, "android:indeterminate") ?? input.view.indeterminate === "true";
  if (own && !isTurning) return drawOwnBar(input, own, area);

  const theme = themeOf(input.context);
  const color = theme.color("colorControlActivated");
  const done = colorAttribute(input, "android:progressTint") ?? color;
  const behind =
    colorAttribute(input, "android:progressBackgroundTint") ??
    fade(theme.color("colorControlNormal"), 0.3);
  const line = middleLine(area, BAR_HEIGHT);
  if (isTurning) {
    const moving = { ...line, x: line.x + line.width * 0.3, width: line.width * 0.4 };
    const tint = colorAttribute(input, "android:indeterminateTint") ?? color;
    return [rectangle(line, { fill: fade(tint, 0.3) }), rectangle(moving, { fill: tint })];
  }
  return [
    rectangle(line, { fill: behind }),
    ...startOf(line, secondFractionOf(input), fade(done, 0.3)),
    ...startOf(line, fractionOf(input), done),
  ];
}

/** A line of this height through the middle of an area. */
export function middleLine(area: Area, wanted: number): Area {
  const height = Math.min(wanted, area.height);
  return { x: area.x, y: area.y + (area.height - height) / 2, width: area.width, height };
}

/** The first part of a line, or nothing when the part is empty. */
export function startOf(line: Area, part: number, color: CssColor, radius = 0): Shape[] {
  const width = line.width * part;
  if (width <= 0) return [];
  return [rectangle({ ...line, width }, { fill: color, ...(radius > 0 && { radius }) })];
}

/** Draws the bar with a drawable of the author. The ids of its layers say what each of them shows. */
export function drawOwnBar(input: WidgetInput, drawable: Drawable, area: Area): Shape[] {
  const levelOf = (id: string) => {
    if (id === "background") return 0;
    return id === "secondaryProgress" ? secondFractionOf(input) : fractionOf(input);
  };
  const bar: Drawable =
    drawable.kind === "layers"
      ? { ...drawable, layers: drawable.layers.map(cutPicture) }
      : drawable;
  return drawDrawable(bar, area, levelOf);
}

/** Android cuts off a picture by itself. A shape of the author needs a `<clip>` around it. */
function cutPicture(layer: DrawableLayer): DrawableLayer {
  const isLevel = layer.id === "progress" || layer.id === "secondaryProgress";
  if (!isLevel || !isPicture(layer.drawable)) return layer;
  return { ...layer, drawable: { kind: "part", drawable: layer.drawable, isCut: true } };
}

/** A picture with a gravity is the only layer of its drawable. */
function isPicture(drawable: Drawable): boolean {
  if (drawable.kind !== "layers") return drawable.kind === "picture";
  return drawable.layers.length === 1 && drawable.layers[0]!.drawable.kind === "picture";
}

const CIRCULAR_INDICATOR: RingLook = { size: 48, radius: 18, lineWidth: 4 };

/** The round indicator of Material Components. */
export const circularIndicator: Widget = {
  measure: (input, width, height) =>
    sizeWith(input, squareOf(indicatorRing(input).size), width, height),
  draw(input, width, height) {
    const look = indicatorRing(input);
    const area = areaInside(width, height, paddingOf(input));
    const side = Math.min(look.size, area.width, area.height);
    const place = {
      x: area.x + (area.width - side) / 2,
      y: area.y + (area.height - side) / 2,
      width: side,
      height: side,
    };
    const track = colorAttribute(input, "app:trackColor");
    const isTurning = flagAttribute(input, "android:indeterminate") ?? false;
    return [
      ...drawChosenBackground(input, width, height),
      ...(track ? drawRing(place, look, 1, track) : []),
      ...drawRing(place, look, isTurning ? TURNING_PART : fractionOf(input), indicatorColor(input)),
    ];
  },
};

function indicatorRing(input: WidgetInput): RingLook {
  const outer = sizeAttribute(input, "app:indicatorSize") ?? 40;
  const lineWidth = sizeAttribute(input, "app:trackThickness") ?? CIRCULAR_INDICATOR.lineWidth;
  const inset = sizeAttribute(input, "app:indicatorInset") ?? 4;
  return {
    size: Math.max(1, outer + inset * 2),
    radius: Math.max(0, (outer - lineWidth) / 2),
    lineWidth,
  };
}

function indicatorColor(input: WidgetInput): CssColor {
  return (
    colorAttribute(input, "app:indicatorColor") ?? themeOf(input.context).color("colorPrimary")
  );
}

/** The line of Material Components that shows how much is done. */
export const linearIndicator: Widget = {
  measure: (input, width, height) => {
    const line = sizeAttribute(input, "app:trackThickness") ?? BAR_HEIGHT;
    const wide = width.mode === "unlimited" ? 240 : width.size;
    return { width: wide, height: fit(line, height) };
  },
  draw(input, width, height) {
    const thickness = sizeAttribute(input, "app:trackThickness") ?? BAR_HEIGHT;
    const line = middleLine({ x: 0, y: 0, width, height }, thickness);
    const corner = sizeAttribute(input, "app:trackCornerRadius") ?? 0;
    const radius = Math.min(corner, line.height / 2, line.width / 2);
    const { design, color } = themeOf(input.context);
    const standardTrack =
      design === "material3" ? color("colorSecondaryContainer") : fade(indicatorColor(input), 0.24);
    const track = colorAttribute(input, "app:trackColor") ?? standardTrack;
    const isTurning = flagAttribute(input, "android:indeterminate") ?? false;
    const part = isTurning ? 0.4 : fractionOf(input);
    return [
      ...drawChosenBackground(input, width, height),
      rectangle(line, { fill: track, ...(radius > 0 && { radius }) }),
      ...startOf(line, part, indicatorColor(input), radius),
    ];
  },
};

/** The indicator of newer Material apps is a soft shape that turns. */
export const loadingIndicator: Widget = {
  measure: (input, width, height) =>
    sizeWith(input, squareOf(Math.max(48, loadingShapeSize(input))), width, height),
  draw(input, width, height) {
    const area = areaInside(width, height, paddingOf(input));
    const side = Math.min(area.width, area.height, loadingShapeSize(input));
    const shape = {
      x: area.x + (area.width - side) / 2,
      y: area.y + (area.height - side) / 2,
      width: side,
      height: side,
    };
    return [
      ...drawChosenBackground(input, width, height),
      rectangle(shape, { fill: indicatorColor(input), radius: side * 0.36 }),
    ];
  },
};

function loadingShapeSize(input: WidgetInput): number {
  return sizeAttribute(input, "app:indicatorSize") ?? 34;
}

const MOST_STARS = 50;

/** The distance between two stars, for every style. The star itself is a little smaller. */
const STAR_SIZES = { normal: 48, indicator: 36, small: 16 };
/** The drawable of the large stars has some room below them. */
const NORMAL_BAR_HEIGHT = 57;

/** A row of stars. */
export const ratingBar: Widget = {
  measure(input, width, height) {
    const star = starSize(input);
    const barHeight = star === STAR_SIZES.normal ? NORMAL_BAR_HEIGHT : star;
    const size = sizeWith(input, { width: 0, height: barHeight }, width, height);
    // Android forgets the padding here, so a padding cuts off a part of the last star.
    return { ...size, width: fit(star * starCount(input), width) };
  },
  draw(input, width, height) {
    const theme = themeOf(input.context);
    const area = areaInside(width, height, paddingOf(input));
    const step = starSize(input);
    const size = Math.min(step * 0.86, area.height);
    const inset = (step - size) / 2;
    const full =
      colorAttribute(input, "android:progressTint") ?? theme.color("colorControlActivated");
    const empty = fade(
      colorAttribute(input, "android:progressBackgroundTint") ?? theme.color("colorControlNormal"),
      theme.disabledOpacity,
    );
    // The stars repeat until the end of the view, and the rating is a part of its whole width.
    const count = Math.min(MOST_STARS, Math.round(area.width / step));
    const lit = Math.round((count * ratingOf(input)) / starCount(input));
    const stars = Array.from({ length: count }, (_, index) => {
      const x = area.x + index * step + inset;
      return icon("star", x, area.y + Math.min(inset, 3), size, index < lit ? full : empty);
    });
    return [...drawChosenBackground(input, width, height), ...stars];
  },
};

function starSize(input: WidgetInput): number {
  const style = attribute(input, "style") ?? "";
  if (style.includes("Small")) return STAR_SIZES.small;
  return style.includes("Indicator") ? STAR_SIZES.indicator : STAR_SIZES.normal;
}

function starCount(input: WidgetInput): number {
  const count = numberAttribute(input, "android:numStars") ?? 5;
  return Math.max(1, Math.min(MOST_STARS, Math.round(count)));
}

function ratingOf(input: WidgetInput): number {
  return Math.max(0, numberAttribute(input, "android:rating") ?? 0);
}
