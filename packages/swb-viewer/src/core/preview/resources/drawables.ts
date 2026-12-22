/** Reads backgrounds: colors, pictures and the drawables that authors wrote as XML. */
import { horizontalAlignment, parseGravity, verticalAlignment } from "../layout/gravity";
import type { CssColor, PreviewImage } from "../types";
import type { Insets, Size } from "../widget";
import { mix, type ColorReader } from "./colors";
import { APP_ICON, type ImageFinder } from "./images";
import { NO_PADDING } from "./insets";
import { parseNumber } from "./numbers";
import { parseReference } from "./references";
import { defaultItem } from "./states";
import { childElements, type XmlElement } from "./xml";

/**
 * `layers` lie on top of each other, from the lowest to the highest. A `part` grows with a level,
 * such as the progress of a bar: it is cut off there, or drawn smaller.
 */
export type Drawable =
  | { kind: "color"; color: CssColor }
  | { kind: "picture"; image: PreviewImage }
  | ({ kind: "shape" } & ShapeDrawable)
  | { kind: "layers"; layers: DrawableLayer[] }
  | { kind: "part"; drawable: Drawable; isCut: boolean };

/** A `<shape>` that the author wrote. */
export interface ShapeDrawable {
  outline: "rectangle" | "oval" | "line" | "ring";
  /** Top left, top right, bottom right and bottom left. */
  radius: readonly [number, number, number, number];
  fill: CssColor | null;
  gradient: GradientDrawable | null;
  stroke: CssColor | null;
  strokeWidth: number;
  /** The width of the line that a ring consists of. Unknown when it depends on the size. */
  thickness: number | null;
  size: Size | null;
  padding: Insets | null;
}

/** The `<gradient>` of a shape. */
export interface GradientDrawable {
  isRadial: boolean;
  /** In degrees. 0 goes to the right and 90 goes up. */
  angle: number;
  /** For a radial gradient: the middle, as a part of the size, and the radius in dp. */
  centerX: number;
  centerY: number;
  radius: number | null;
  colors: CssColor[];
}

/** One of the drawables in a list, and its place. */
export interface DrawableLayer {
  drawable: Drawable;
  /** The last part of its id, such as `progress` in `@android:id/progress`. */
  id: string;
  inset: Insets;
  /** Whether the view keeps the space of the inset free too. The place in a list does not ask. */
  isPadding: boolean;
  /** `null` when the list does not say. */
  width: number | null;
  height: number | null;
  /** 0 when the list does not say. */
  gravity: number;
}

interface DrawableSources {
  images: ImageFinder;
  color: ColorReader;
  dimension(value: string | undefined): number | null;
}

/** One drawable can name others. These limits end a circle and a list that grows without end. */
const MAX_DEPTH = 8;
const MAX_PARTS = 200;

const NOTHING: Drawable = { kind: "layers", layers: [] };

const CENTER_HORIZONTAL = parseGravity("center_horizontal");
const CENTER_VERTICAL = parseGravity("center_vertical");
const FILL = parseGravity("fill");

/** Returns `null` for a value that the project cannot explain, such as a drawable of Android. */
export function createDrawableReader(sources: DrawableSources): (value: string) => Drawable | null {
  const known = new Map<string, Drawable | null>();
  return (value) => {
    let drawable = known.get(value);
    if (drawable === undefined) {
      drawable = createReading(sources).readValue(value, 0);
      known.set(value, drawable);
    }
    return drawable;
  };
}

function createReading({ images, color, dimension }: DrawableSources) {
  let parts = 0;

  const readValue = (value: string, depth: number): Drawable | null => {
    if (value === "@null" || /selectableItemBackground/.test(value)) return NOTHING;
    if (depth > MAX_DEPTH || ++parts > MAX_PARTS) return NOTHING;
    const icon = value === `@${APP_ICON}` ? images.image(APP_ICON) : null;
    if (icon) return { kind: "picture", image: icon };
    const reference = parseReference(value);
    if (reference?.type === "drawable" && !reference.isAndroid) {
      const image = images.image(reference.name);
      if (image) return { kind: "picture", image };
      const element = images.drawable(reference.name);
      return element && readElement(element, depth);
    }
    const fill = color(value);
    return fill === null ? null : { kind: "color", color: fill };
  };

  const readElement = (element: XmlElement, depth: number): Drawable => {
    if (depth > MAX_DEPTH || ++parts > MAX_PARTS) return NOTHING;
    switch (element.name) {
      case "shape":
        return { kind: "shape", ...readShape(element) };
      case "selector":
      case "animated-selector": {
        const item = defaultItem(element);
        return item ? readContent(item, depth) : NOTHING;
      }
      case "layer-list":
      case "ripple":
        return { kind: "layers", layers: readLayers(element, depth) };
      case "transition":
        return { kind: "layers", layers: readLayers(element, depth).slice(0, 1) };
      case "inset":
        return { kind: "layers", layers: [readInset(element, depth)] };
      case "bitmap":
        return readBitmap(element, depth);
      case "nine-patch":
        return readValue(attribute(element, "src") ?? "@null", depth + 1) ?? NOTHING;
      case "color":
        return readValue(attribute(element, "color") ?? "@null", depth + 1) ?? NOTHING;
      case "clip":
      case "scale": {
        const isCut = element.name === "clip";
        return { kind: "part", drawable: readContent(element, depth), isCut };
      }
      case "rotate":
        return readContent(element, depth);
      default:
        return NOTHING;
    }
  };

  /** A picture with a gravity keeps its size. It stands in the middle where the gravity says nothing. */
  const readBitmap = (element: XmlElement, depth: number): Drawable => {
    const picture = readValue(attribute(element, "src") ?? "@null", depth + 1) ?? NOTHING;
    const written = parseGravity(attribute(element, "gravity") ?? "fill");
    const across = horizontalAlignment(written) === null ? CENTER_HORIZONTAL : 0;
    const down = verticalAlignment(written) === null ? CENTER_VERTICAL : 0;
    const gravity = written | across | down;
    if (gravity === FILL) return picture;
    const layer = { drawable: picture, id: "", inset: NO_PADDING, isPadding: false, gravity };
    return { kind: "layers", layers: [{ ...layer, width: null, height: null }] };
  };

  /** What an item shows stands in an attribute or in an element of its own. */
  const readContent = (item: XmlElement, depth: number): Drawable => {
    const value = attribute(item, "drawable");
    if (value) return readValue(value, depth + 1) ?? NOTHING;
    const element = childElements(item)[0];
    return element ? readElement(element, depth + 1) : NOTHING;
  };

  const size = (element: XmlElement, name: string) => dimension(attribute(element, name));

  const readLayers = (list: XmlElement, depth: number): DrawableLayer[] =>
    childElements(list)
      // The mask of a ripple only shows while a finger is on the view.
      .filter((item) => item.name === "item" && attribute(item, "id") !== "@android:id/mask")
      .slice(0, MAX_PARTS)
      .map((item) => ({
        drawable: readContent(item, depth),
        id: attribute(item, "id")?.replace(/^.*\//, "") ?? "",
        isPadding: false,
        inset: {
          left: size(item, "start") ?? size(item, "left") ?? 0,
          top: size(item, "top") ?? 0,
          right: size(item, "end") ?? size(item, "right") ?? 0,
          bottom: size(item, "bottom") ?? 0,
        },
        width: size(item, "width"),
        height: size(item, "height"),
        gravity: parseGravity(attribute(item, "gravity") ?? ""),
      }));

  const readInset = (element: XmlElement, depth: number): DrawableLayer => {
    const all = size(element, "inset") ?? 0;
    return {
      drawable: readContent(element, depth),
      id: "",
      isPadding: true,
      inset: {
        left: size(element, "insetLeft") ?? all,
        top: size(element, "insetTop") ?? all,
        right: size(element, "insetRight") ?? all,
        bottom: size(element, "insetBottom") ?? all,
      },
      width: null,
      height: null,
      gravity: 0,
    };
  };

  const readShape = (element: XmlElement): ShapeDrawable => {
    const part = (name: string) => childElements(element).find((child) => child.name === name);
    const paint = (from: XmlElement | undefined) => color((from && attribute(from, "color")) ?? "");
    const corners = part("corners");
    const corner = (name: string) =>
      (corners && (size(corners, name) ?? size(corners, "radius"))) ?? 0;
    const stroke = part("stroke");
    const gradient = part("gradient");
    const ownSize = part("size");
    const padding = part("padding");

    return {
      outline: readOutline(attribute(element, "shape")),
      radius: [
        corner("topLeftRadius"),
        corner("topRightRadius"),
        corner("bottomRightRadius"),
        corner("bottomLeftRadius"),
      ],
      fill: paint(part("solid")),
      gradient: gradient ? readGradient(gradient) : null,
      stroke: paint(stroke),
      strokeWidth: (stroke && size(stroke, "width")) ?? 0,
      thickness: size(element, "thickness"),
      size: ownSize
        ? { width: size(ownSize, "width") ?? 0, height: size(ownSize, "height") ?? 0 }
        : null,
      padding: padding
        ? {
            left: size(padding, "left") ?? 0,
            top: size(padding, "top") ?? 0,
            right: size(padding, "right") ?? 0,
            bottom: size(padding, "bottom") ?? 0,
          }
        : null,
    };
  };

  const readGradient = (element: XmlElement): GradientDrawable | null => {
    const colors = ["startColor", "centerColor", "endColor"].flatMap((name) => {
      const value = attribute(element, name);
      return value === undefined ? [] : [color(value) ?? "#00000000"];
    });
    if (colors.length === 0) return null;
    return {
      isRadial: attribute(element, "type") === "radial",
      angle: parseNumber(attribute(element, "angle")) ?? 0,
      centerX: readPart(attribute(element, "centerX")),
      centerY: readPart(attribute(element, "centerY")),
      radius: size(element, "gradientRadius"),
      colors,
    };
  };

  return { readValue };
}

function attribute(element: XmlElement, name: string): string | undefined {
  return element.attributes.get(`android:${name}`);
}

function readOutline(name: string | undefined): ShapeDrawable["outline"] {
  return name === "oval" || name === "line" || name === "ring" ? name : "rectangle";
}

/** Reads `0.25` and `25%` as a part of something. The middle is the standard. */
function readPart(text: string | undefined): number {
  const isPercentage = text?.endsWith("%");
  const value = parseNumber(isPercentage ? text?.slice(0, -1) : text) ?? null;
  if (value === null) return 0.5;
  return isPercentage ? value / 100 : value;
}

/** The color that stands for a whole gradient where only one can be shown. */
export function middleColor(colors: readonly CssColor[]): CssColor {
  const first = colors[0] ?? "#00000000";
  const last = colors[colors.length - 1] ?? first;
  return colors.length > 2 ? colors[1]! : mix(first, last);
}
