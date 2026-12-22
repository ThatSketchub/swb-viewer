/** A small drawing program. Pictures are made of simple shapes, one on top of the other. */
import type { Picture } from "../../../../packages/swb-viewer/test/support/png.ts";

export type Point = readonly [x: number, y: number];

export interface Shape {
  /** How far a point is from the edge of the shape. Below zero inside. */
  distance(x: number, y: number): number;
  /** The rectangle around the shape: left, top, right, bottom. */
  bounds: readonly [number, number, number, number];
}

const EVERYWHERE = [-Infinity, -Infinity, Infinity, Infinity] as const;

const length = (x: number, y: number) => Math.sqrt(x * x + y * y);

export function circle(x: number, y: number, radius: number): Shape {
  return {
    distance: (px, py) => length(px - x, py - y) - radius,
    bounds: [x - radius, y - radius, x + radius, y + radius],
  };
}

export function ellipse(x: number, y: number, radiusX: number, radiusY: number): Shape {
  return {
    distance(px, py) {
      const relative = length((px - x) / radiusX, (py - y) / radiusY);
      const slope = length((px - x) / radiusX ** 2, (py - y) / radiusY ** 2);
      return slope === 0 ? -radiusX : (relative * (relative - 1)) / slope;
    },
    bounds: [x - radiusX, y - radiusY, x + radiusX, y + radiusY],
  };
}

/** A line with round ends. */
export function stroke([x1, y1]: Point, [x2, y2]: Point, thickness: number): Shape {
  const radius = thickness / 2;
  const [dx, dy] = [x2 - x1, y2 - y1];
  const squared = dx * dx + dy * dy || 1;
  return {
    distance(px, py) {
      const along = Math.min(1, Math.max(0, ((px - x1) * dx + (py - y1) * dy) / squared));
      return length(px - x1 - along * dx, py - y1 - along * dy) - radius;
    },
    bounds: [
      Math.min(x1, x2) - radius,
      Math.min(y1, y2) - radius,
      Math.max(x1, x2) + radius,
      Math.max(y1, y2) + radius,
    ],
  };
}

/** A shape with two pointed ends: the part that two large circles have in common. */
export function leaf([x1, y1]: Point, [x2, y2]: Point, width: number): Shape {
  const half = length(x2 - x1, y2 - y1) / 2;
  const [middleX, middleY] = [(x1 + x2) / 2, (y1 + y2) / 2];
  const [acrossX, acrossY] = [(y1 - y2) / (2 * half), (x2 - x1) / (2 * half)];
  const radius = (half * half + (width * width) / 4) / width;
  const offset = radius - width / 2;
  return {
    distance(px, py) {
      const [x, y] = [px - middleX, py - middleY];
      const one = length(x - acrossX * offset, y - acrossY * offset);
      const other = length(x + acrossX * offset, y + acrossY * offset);
      return Math.max(one, other) - radius;
    },
    bounds: [middleX - half, middleY - half, middleX + half, middleY + half],
  };
}

/** A shape with straight sides whose corners all point outwards. The points go clockwise. */
export function polygon(...points: Point[]): Shape {
  const sides = points.map(([x1, y1], index) => {
    const [x2, y2] = points[(index + 1) % points.length]!;
    const size = length(x2 - x1, y2 - y1);
    return { x: x1, y: y1, outX: (y2 - y1) / size, outY: (x1 - x2) / size };
  });
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return {
    distance: (px, py) =>
      Math.max(...sides.map(({ x, y, outX, outY }) => (px - x) * outX + (py - y) * outY)),
    bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
  };
}

export function box(x: number, y: number, width: number, height: number, corner = 0): Shape {
  const [halfWidth, halfHeight] = [width / 2, height / 2];
  return {
    distance(px, py) {
      const outsideX = Math.abs(px - x - halfWidth) - halfWidth + corner;
      const outsideY = Math.abs(py - y - halfHeight) - halfHeight + corner;
      const outside = length(Math.max(outsideX, 0), Math.max(outsideY, 0));
      return outside + Math.min(Math.max(outsideX, outsideY), 0) - corner;
    },
    bounds: [x, y, x + width, y + height],
  };
}

/** The part of a shape that is also inside another one. */
export function inside(shape: Shape, other: Shape): Shape {
  return {
    distance: (x, y) => Math.max(shape.distance(x, y), other.distance(x, y)),
    bounds: shape.bounds,
  };
}

export const everything: Shape = { distance: () => -1, bounds: EVERYWHERE };

/** `0xRRGGBB`, or a color for each row of the picture. */
export type Color = number | ((y: number) => number);

export interface Layer {
  shape: Shape;
  color: Color;
  /** From 0 to 1. */
  opacity: number;
}

export function fill(shape: Shape, color: Color, opacity = 1): Layer {
  return { shape, color, opacity };
}

/** A color that changes from `from` at the height `top` to `to` at the height `bottom`. */
export function fade(from: number, to: number, top: number, bottom: number): Color {
  return (y) => mix(from, to, Math.min(1, Math.max(0, (y - top) / (bottom - top))));
}

function mix(from: number, to: number, share: number): number {
  const channel = (shift: number) => {
    const [start, end] = [(from >> shift) & 0xff, (to >> shift) & 0xff];
    return Math.round(start + (end - start) * share) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}

/** How many steps there are from an empty pixel to a full one. More of them make larger files. */
const EDGE_STEPS = 4;

/** Draws the layers on a transparent picture, the first one at the back. */
export function draw(width: number, height: number, layers: readonly Layer[]): Picture {
  const pixels = new Uint8Array(width * height * 4);
  for (const { shape, color, opacity } of layers) {
    const [left, top, right, bottom] = shape.bounds;
    const lastRow = Math.min(height - 1, Math.ceil(bottom));
    const lastColumn = Math.min(width - 1, Math.ceil(right));
    for (let row = Math.max(0, Math.floor(top) - 1); row <= lastRow; row++) {
      const rowColor = typeof color === "number" ? color : color(row);
      for (let column = Math.max(0, Math.floor(left) - 1); column <= lastColumn; column++) {
        // A pixel on the edge is only partly covered, which makes the edge look smooth.
        const covered = Math.min(1, 0.5 - shape.distance(column + 0.5, row + 0.5));
        const share = Math.round(covered * EDGE_STEPS) / EDGE_STEPS;
        if (share > 0) paint(pixels, (row * width + column) * 4, rowColor, share * opacity);
      }
    }
  }
  return { width, height, pixels };
}

/** Puts a color over the pixel that is there already. */
function paint(pixels: Uint8Array, at: number, color: number, opacity: number): void {
  const before = pixels[at + 3]! / 255;
  const after = opacity + before * (1 - opacity);
  for (const [channel, shift] of [16, 8, 0].entries()) {
    const old = pixels[at + channel]! * before * (1 - opacity);
    pixels[at + channel] = Math.round((((color >> shift) & 0xff) * opacity + old) / after);
  }
  pixels[at + 3] = Math.round(after * 255);
}
