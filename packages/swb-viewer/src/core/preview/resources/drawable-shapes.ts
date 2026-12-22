/** Draws a drawable in a given space, and tells what it asks of the view around it. */
import { align, horizontalAlignment, verticalAlignment, type Alignment } from "../layout/gravity";
import type { Gradient, Shape } from "../types";
import type { Insets, Size } from "../widget";
import { isInvisible } from "./colors";
import {
  middleColor,
  type Drawable,
  type DrawableLayer,
  type GradientDrawable,
  type ShapeDrawable,
} from "./drawables";
import { addInsets } from "./insets";

interface Area extends Size {
  x: number;
  y: number;
}

/** Nothing raises the level of a drawable outside a bar, so its parts stay empty there. */
const NO_LEVEL: (id: string) => number = () => 0;

/**
 * `levelOf` tells for the id of a layer how much of its part shows, between 0 and 1. A drawable
 * without layers asks for the empty id.
 */
export function drawDrawable(drawable: Drawable, area: Area, levelOf = NO_LEVEL, id = ""): Shape[] {
  const { x, y, width, height } = area;
  if (!(width > 0 && height > 0)) return [];
  switch (drawable.kind) {
    case "color":
      return isInvisible(drawable.color)
        ? []
        : [{ kind: "rect", x, y, width, height, fill: drawable.color }];
    case "picture":
      return [{ kind: "image", name: drawable.image.name, x, y, width, height }];
    case "shape":
      return drawShape(drawable, area);
    case "layers":
      return drawable.layers.flatMap((layer) =>
        drawDrawable(layer.drawable, layerArea(layer, area), levelOf, layer.id || id),
      );
    case "part": {
      const part = { ...area, width: width * levelOf(id) };
      if (!drawable.isCut) return drawDrawable(drawable.drawable, part);
      return part.width > 0
        ? drawDrawable(drawable.drawable, area).map((shape) => cutShape(shape, part))
        : [];
    }
  }
}

/** Leaves out what lies to the right of an area. */
function cutShape(shape: Shape, area: Area): Shape {
  const right = area.x + area.width;
  if (shape.kind === "image") return { ...shape, clip: area };
  if (shape.kind !== "rect" || shape.x + shape.width <= right) return shape;
  const { radius = 0 } = shape;
  const [topLeft, , , bottomLeft] = typeof radius === "number" ? Array(4).fill(radius) : radius;
  const largest = Math.min(shape.width, shape.height) / 2;
  return {
    ...shape,
    width: Math.max(0, right - shape.x),
    radius: [Math.min(topLeft, largest), 0, 0, Math.min(bottomLeft, largest)],
  };
}

function layerArea({ drawable, inset, width, height, gravity }: DrawableLayer, area: Area): Area {
  const spaceX = area.width - inset.left - inset.right;
  const spaceY = area.height - inset.top - inset.bottom;
  const own = drawableSize(drawable);
  const across = placeLayer(horizontalAlignment(gravity), spaceX, width, own.width);
  const down = placeLayer(verticalAlignment(gravity), spaceY, height, own.height);
  return {
    x: area.x + inset.left + across.start,
    y: area.y + inset.top + down.start,
    width: across.size,
    height: down.size,
  };
}

/** Without a size in the list, a layer only keeps the size of its picture when it has a gravity. */
function placeLayer(
  alignment: Alignment,
  space: number,
  written: number | null,
  own: number,
): { start: number; size: number } {
  const size = written ?? (alignment === null ? 0 : own);
  if (alignment === "fill" || (written === null && size === 0)) return { start: 0, size: space };
  return { start: align(alignment, space, size, 0, 0), size };
}

function drawShape(shape: ShapeDrawable, area: Area): Shape[] {
  const fill = shape.fill && !isInvisible(shape.fill) ? shape.fill : undefined;
  const gradient = shape.gradient ? placeGradient(shape.gradient, area) : undefined;
  const hasStroke = shape.stroke !== null && shape.strokeWidth > 0 && !isInvisible(shape.stroke);
  const paint: Paint = {
    ...(gradient ? { fill: middleColor(shape.gradient!.colors), gradient } : fill && { fill }),
    ...(hasStroke && { stroke: shape.stroke!, strokeWidth: shape.strokeWidth }),
  };
  if (!paint.fill && !hasStroke) return [];

  // Android keeps the whole line inside the space, also when the line has no color.
  const inset = Math.max(0, shape.strokeWidth / 2);
  const inner: Area = {
    x: area.x + inset,
    y: area.y + inset,
    width: Math.max(0, area.width - inset * 2),
    height: Math.max(0, area.height - inset * 2),
  };
  switch (shape.outline) {
    case "rectangle":
      return [{ kind: "rect", ...inner, ...radiusOf(shape), ...paint }];
    case "oval":
      return [ovalOf(inner, paint)];
    case "line":
      return hasStroke ? [lineOf(area, shape)] : [];
    case "ring":
      return [ringOf(area, shape, paint.fill ?? shape.stroke!)];
  }
}

function radiusOf({ radius }: ShapeDrawable) {
  if (radius.every((corner) => corner === radius[0])) return radius[0] > 0 && { radius: radius[0] };
  return { radius };
}

type Paint = Pick<Shape & { kind: "path" }, "fill" | "gradient" | "stroke" | "strokeWidth">;

function ovalOf({ x, y, width, height }: Area, paint: Paint): Shape {
  if (Math.abs(width - height) < 0.01) {
    return { kind: "rect", x, y, width, height, radius: width / 2, ...paint };
  }
  const [radiusX, radiusY] = [width / 2, height / 2];
  const half = `A${radiusX} ${radiusY} 0 0 1`;
  const d = `M${x} ${y + radiusY}${half} ${x + width} ${y + radiusY}${half} ${x} ${y + radiusY}Z`;
  return { kind: "path", d, x: 0, y: 0, ...paint };
}

function lineOf({ x, y, width, height }: Area, { stroke, strokeWidth }: ShapeDrawable): Shape {
  const d = `M${x} ${y + height / 2}H${x + width}`;
  return { kind: "path", d, x: 0, y: 0, stroke: stroke!, strokeWidth };
}

/** Without sizes of its own, a ring has a third of the width as its hole and a ninth as its line. */
function ringOf(area: Area, { thickness }: ShapeDrawable, color: string): Shape {
  const line = thickness ?? area.width / 9;
  const radius = area.width / 3 + line / 2;
  const x = area.x + area.width / 2 - radius;
  const y = area.y + area.height / 2;
  const half = `a${radius} ${radius} 0 0 1`;
  const d = `M${x} ${y}${half} ${radius * 2} 0${half} ${-radius * 2} 0Z`;
  return { kind: "path", d, x: 0, y: 0, stroke: color, strokeWidth: line };
}

function placeGradient(gradient: GradientDrawable, { x, y, width, height }: Area): Gradient {
  const last = Math.max(1, gradient.colors.length - 1);
  const stops = gradient.colors.map((color, index) => ({ offset: index / last, color }));
  if (gradient.isRadial) {
    return {
      kind: "radial",
      centerX: x + width * gradient.centerX,
      centerY: y + height * gradient.centerY,
      radius: gradient.radius ?? Math.min(width, height) / 2,
      stops,
    };
  }
  // The colors go from edge to edge or from corner to corner, in steps of 45 degrees.
  const direction = (Math.round(gradient.angle / 45) * Math.PI) / 4;
  const [right, up] = [Math.round(Math.cos(direction)), Math.round(Math.sin(direction))];
  return {
    kind: "linear",
    fromX: x + (width * (1 - right)) / 2,
    fromY: y + (height * (1 + up)) / 2,
    toX: x + (width * (1 + right)) / 2,
    toY: y + (height * (1 - up)) / 2,
    stops,
  };
}

/** The space that a background keeps free. It counts for sides where the view sets no padding. */
export function drawablePadding(drawable: Drawable): Insets | null {
  switch (drawable.kind) {
    case "shape":
      return drawable.padding;
    case "part":
      return drawablePadding(drawable.drawable);
    case "layers": {
      // What is on top of a layer stands inside its padding, so the paddings of all layers add up.
      const paddings = drawable.layers.flatMap(({ drawable: content, inset, isPadding }) => [
        drawablePadding(content),
        isPadding ? inset : null,
      ]);
      const known = paddings.filter((padding) => padding !== null);
      return known.length === 0 ? null : known.reduce(addInsets);
    }
    default:
      return null;
  }
}

/** A view is never smaller than its background picture, unless its size is fixed. */
export function drawableSize(drawable: Drawable): Size {
  switch (drawable.kind) {
    case "color":
      return { width: 0, height: 0 };
    case "picture":
      return { width: drawable.image.width, height: drawable.image.height };
    case "shape":
      return drawable.size ?? { width: 0, height: 0 };
    case "part":
      return drawableSize(drawable.drawable);
    case "layers": {
      const sizes = drawable.layers.map(({ drawable: content, inset, width, height }) => {
        const size = drawableSize(content);
        const [ownWidth, ownHeight] = [width ?? size.width, height ?? size.height];
        return {
          width: ownWidth && ownWidth + inset.left + inset.right,
          height: ownHeight && ownHeight + inset.top + inset.bottom,
        };
      });
      return {
        width: Math.max(0, ...sizes.map((size) => size.width)),
        height: Math.max(0, ...sizes.map((size) => size.height)),
      };
    }
  }
}
