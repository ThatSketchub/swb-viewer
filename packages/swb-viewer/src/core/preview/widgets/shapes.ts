/** Short ways to write the shapes that widgets are made of. */
import type { CssColor, Shape } from "../types";
import type { Area } from "./box";

/** A rectangle, which can have round corners. */
export type Rectangle = Extract<Shape, { kind: "rect" }>;

/** Makes a rectangle that fills an area. */
export function rectangle(area: Area, look: Partial<Rectangle>): Rectangle {
  return { kind: "rect", ...area, ...look };
}

/** Makes a circle around a point. */
export function circle(x: number, y: number, radius: number, fill: CssColor): Rectangle {
  return rectangle(aroundPoint(x, y, radius), { radius, fill });
}

/** `radius` is the distance from the middle to the middle of the line. */
export function ring(
  x: number,
  y: number,
  radius: number,
  lineWidth: number,
  color: CssColor,
): Rectangle {
  return rectangle(aroundPoint(x, y, radius), { radius, stroke: color, strokeWidth: lineWidth });
}

/** A line inside the edge of the area, as Android draws the border of a shape. */
export function borderInside(
  area: Area,
  radius: number,
  lineWidth: number,
  color: CssColor,
): Rectangle {
  const half = lineWidth / 2;
  const inner = {
    x: area.x + half,
    y: area.y + half,
    width: Math.max(0, area.width - lineWidth),
    height: Math.max(0, area.height - lineWidth),
  };
  return rectangle(inner, {
    radius: Math.max(0, radius - half),
    stroke: color,
    strokeWidth: lineWidth,
  });
}

function aroundPoint(x: number, y: number, radius: number): Area {
  return { x: x - radius, y: y - radius, width: radius * 2, height: radius * 2 };
}

/** Shows the form of the shapes in another color, as Android does with a tint. */
export function tintShapes(shapes: readonly Shape[], color: CssColor): Shape[] {
  return shapes.map((shape) => {
    if (shape.kind === "image") return { ...shape, tint: color };
    if (shape.kind === "text") return { ...shape, color };
    const { gradient: _, ...plain } = shape;
    return {
      ...plain,
      ...(shape.fill && { fill: color }),
      ...(shape.stroke && { stroke: color }),
    };
  });
}

/** A part of a ring that starts at the top and goes to the right. 1 is the whole ring. */
export function arc(
  x: number,
  y: number,
  radius: number,
  part: number,
  lineWidth: number,
  color: CssColor,
): Shape {
  if (part >= 1) return ring(x, y, radius, lineWidth, color);
  const angle = part * Math.PI * 2;
  const end = `${round(radius * Math.sin(angle))} ${round(-radius * Math.cos(angle))}`;
  const start = `0 ${round(-radius)}`;
  const d = `M${start}A${round(radius)} ${round(radius)} 0 ${part > 0.5 ? 1 : 0} 1 ${end}`;
  return { kind: "path", d, x, y, stroke: color, strokeWidth: lineWidth };
}

/** Three decimals are more than a screen can show. */
export function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}
