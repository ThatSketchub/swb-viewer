/**
 * The outlines of the blocks, in dp.
 *
 * A block is described as a list of edges, clockwise around it. The outline runs along all of them.
 * The light comes from the top left, so most edges also have a line that makes the block look
 * raised: a light one at the top and on the left, a dark one at the bottom and on the right.
 */

/** The kinds of outlines. A value field and a menu in a block have one as well. */
export type BlockShape =
  "statement" | "cap" | "header" | "loop" | "ifElse" | "boolean" | "number" | "rectangle" | "menu";

/** SVG path data for a block at 0,0. */
export interface ShapePaths {
  /** The whole block, to be filled. */
  outline: string;
  /** The dark lines along its edges. */
  shadow: string;
  /** The light lines along its edges, or an empty string. */
  highlight: string;
}

/** The part of a block between two spaces for other blocks. Most blocks have only one. */
export interface Bar {
  top: number;
  bottom: number;
}

/** How deep the notch is that connects two blocks. */
export const NOTCH_DEPTH = 3;
/** How far the blocks inside a loop are moved to the right. */
export const ARM_INDENT = 15;
/** The height of an empty space for blocks. */
export const EMPTY_STACK = 12;
/**
 * The lines along the edges lie just inside the block. On most phones the dark ones are a little
 * thinner than the light ones, because Sketchware Pro rounds half a line down to whole pixels.
 */
export const HIGHLIGHT_WIDTH = 1;
/** The width of the dark lines. */
export const SHADOW_WIDTH = 2 / 3;

const CORNER = 3;
const INNER_CORNER = 2;
/** From the left end of an edge to its notch. */
const NOTCH_START = 15;
const NOTCH_WIDTH = 16;
/** The height of the bars that follow the blocks inside a loop, also of the one with "else". */
const LOWER_BAR_HEIGHT = 15;
const HAT_WIDTH = 60;
const HAT_HEIGHT = 6;

type Side = "left" | "top" | "right" | "bottom";

/** A point, and the sides of the block that it is on. A line along the edge keeps away from them. */
type EdgePoint = [x: number, y: number, ...sides: Side[]];

/** A row of points with straight lines between them. */
interface StraightEdge {
  line: "light" | "dark" | null;
  points: EdgePoint[];
}

/** A part of an ellipse, from the end of the edge before it to `end`. */
interface CurvedEdge {
  radiusX: number;
  radiusY: number;
  end: EdgePoint;
}

/** Between the end of one edge and the start of the next, the outline goes straight on. */
type Edge = StraightEdge | CurvedEdge;

/**
 * The outline of a block and the lines along its edges. `top` is the height of the bar with the
 * text. `stack1` and `stack2` are the heights of the blocks inside a loop and in its second part.
 */
export function shapePaths(
  shape: BlockShape,
  width: number,
  top: number,
  stack1: number,
  stack2: number,
): ShapePaths {
  if (shape === "number") return pillPaths(width, top);
  const edges = edgesOf(shape, width, barsOf(shape, top, stack1, stack2));
  return {
    outline: outlineAlong(edges),
    shadow: linesAlong(edges, "dark", SHADOW_WIDTH),
    highlight: linesAlong(edges, "light", HIGHLIGHT_WIDTH),
  };
}

/** The bars of a block from top to bottom. The blocks inside it are between them. */
export function barsOf(shape: BlockShape, top: number, stack1: number, stack2: number): Bar[] {
  const stacks = shape === "ifElse" ? [stack1, stack2] : shape === "loop" ? [stack1] : [];
  const bars: Bar[] = [{ top: 0, bottom: top }];
  let bottom = top;
  for (const stack of stacks) {
    // The notch of the last block inside reaches into the next bar.
    const nextTop = bottom + stack - NOTCH_DEPTH;
    bottom = nextTop + LOWER_BAR_HEIGHT;
    bars.push({ top: nextTop, bottom });
  }
  return bars;
}

/** Whether another block can follow below. */
export function connectsBelow(shape: BlockShape): boolean {
  return shape === "statement" || shape === "header" || shape === "loop" || shape === "ifElse";
}

/** The triangle at the right end of a menu, as SVG path data. */
export function menuArrow(width: number): string {
  return `M${round(width - 10)} 4h6l-3 6Z`;
}

// ---------------------------------------------------------------------------------------------
// The edges of each shape

function edgesOf(shape: BlockShape, width: number, bars: Bar[]): Edge[] {
  const height = bars.at(-1)!.bottom;
  switch (shape) {
    case "boolean":
      return hexagon(width, height);
    case "rectangle":
    case "menu":
      return rectangle(width, height);
    default:
      return connectedBars(shape, width, bars);
  }
}

function hexagon(width: number, height: number): Edge[] {
  const tip = height / 2;
  return [
    {
      line: "light",
      points: [
        [0, tip, "left"],
        [tip, 0, "top"],
        [width - tip, 0, "top"],
      ],
    },
    {
      line: "dark",
      points: [
        [width, tip, "right"],
        [width - tip, height, "bottom"],
        [tip, height, "bottom"],
      ],
    },
  ];
}

function rectangle(width: number, height: number): Edge[] {
  return [
    {
      line: "light",
      points: [
        [0, height, "left", "bottom"],
        [0, 0, "left", "top"],
        [width, 0, "right", "top"],
      ],
    },
    {
      line: "dark",
      points: [
        [width, 0, "right"],
        [width, height, "right", "bottom"],
        [0, height, "bottom"],
      ],
    },
  ];
}

/** A block of a script. An arm on the left connects its bars, so it is open on the right. */
function connectedBars(shape: BlockShape, width: number, bars: Bar[]): Edge[] {
  const hasHat = shape === "header";
  const height = bars.at(-1)!.bottom;
  const edges: Edge[] = [hasHat ? topBesideHat(width) : topBesideNotch(width)];

  bars.forEach((bar, index) => {
    const nextBar = bars[index + 1];
    const upperEdge = index === 0 && hasHat ? HAT_HEIGHT : bar.top;
    edges.push({
      line: "dark",
      points: [
        [width, upperEdge + CORNER, "right"],
        [width, bar.bottom - CORNER, "right"],
      ],
    });
    if (nextBar) {
      const notch = notchBelow(ARM_INDENT + NOTCH_START, bar.bottom);
      edges.push(lowerEdge(width, bar.bottom, notch, ARM_INDENT + INNER_CORNER));
      edges.push(...insideOfArm(width, bar.bottom, nextBar.top));
    } else {
      const notch = connectsBelow(shape) ? notchBelow(NOTCH_START, bar.bottom) : [];
      edges.push(lowerEdge(width, bar.bottom, notch, CORNER));
    }
  });

  edges.push(...(hasHat ? leftWithHat(height) : leftWithCorner(height)));
  return edges;
}

/** The upper edge from the notch to the right. The left side of the notch has no line. */
function topBesideNotch(width: number): Edge {
  const end = NOTCH_START + NOTCH_WIDTH;
  return {
    line: "light",
    points: [
      [NOTCH_START + NOTCH_DEPTH, NOTCH_DEPTH, "top"],
      [end - NOTCH_DEPTH, NOTCH_DEPTH, "top"],
      [end, 0, "top"],
      [width - CORNER, 0, "top"],
    ],
  };
}

/** The left side up to the notch. */
function leftWithCorner(height: number): Edge[] {
  return [
    {
      line: "light",
      points: [
        [0, height - CORNER, "left"],
        [0, CORNER, "left"],
        [CORNER, 0, "top"],
        [NOTCH_START, 0, "top"],
      ],
    },
  ];
}

function topBesideHat(width: number): Edge {
  return { line: null, points: [[width - CORNER, HAT_HEIGHT]] };
}

/** The left side of a header and its hat. They have no light line. */
function leftWithHat(height: number): Edge[] {
  return [
    {
      line: null,
      points: [
        [0, height - CORNER],
        [0, HAT_HEIGHT],
      ],
    },
    { radiusX: HAT_WIDTH / 2, radiusY: HAT_HEIGHT, end: [HAT_WIDTH, HAT_HEIGHT] },
  ];
}

/** The lower edge of a bar with the corner on its right, from there to `left`. */
function lowerEdge(width: number, y: number, notch: EdgePoint[], left: number): Edge {
  return {
    line: "dark",
    points: [
      [width, y - CORNER, "bottom"],
      [width - CORNER, y, "bottom"],
      ...notch,
      [left, y, "bottom"],
    ],
  };
}

/** The notch that reaches into the next block, from right to left. */
function notchBelow(start: number, y: number): EdgePoint[] {
  const end = start + NOTCH_WIDTH;
  return [
    [end, y, "bottom"],
    [end - NOTCH_DEPTH, y + NOTCH_DEPTH, "bottom"],
    [start + NOTCH_DEPTH, y + NOTCH_DEPTH, "bottom"],
    [start, y, "bottom"],
  ];
}

/** The edges around a space for blocks: down along the arm, and then along the next bar. */
function insideOfArm(width: number, top: number, bottom: number): Edge[] {
  const start = ARM_INDENT + INNER_CORNER;
  return [
    {
      line: "dark",
      points: [
        [start, top, "bottom"],
        [ARM_INDENT, top + INNER_CORNER, "right"],
        [ARM_INDENT, bottom - INNER_CORNER, "right"],
      ],
    },
    {
      line: "light",
      points: [
        [start, bottom, "top"],
        [width - CORNER, bottom, "top"],
      ],
    },
  ];
}

// ---------------------------------------------------------------------------------------------
// From edges to paths

function outlineAlong(edges: Edge[]): string {
  let path = "";
  let last = "";
  const draw = (command: string, [x, y]: EdgePoint) => {
    const point = pair(x, y);
    if (point !== last) path += command + point;
    last = point;
  };
  for (const edge of edges) {
    if ("points" in edge) {
      for (const point of edge.points) draw(path === "" ? "M" : "L", point);
    } else {
      draw(`A${pair(edge.radiusX, edge.radiusY)} 0 0 1 `, edge.end);
    }
  }
  return `${path}Z`;
}

/** The light or the dark lines. They are moved into the block by half of their own width. */
function linesAlong(edges: Edge[], line: "light" | "dark", lineWidth: number): string {
  let path = "";
  for (const edge of edges) {
    if (!("points" in edge) || edge.line !== line) continue;
    path += `M${edge.points.map((point) => moveInside(point, lineWidth / 2)).join("L")}`;
  }
  return path;
}

function moveInside([x, y, ...sides]: EdgePoint, distance: number): string {
  for (const side of sides) {
    if (side === "left") x += distance;
    if (side === "right") x -= distance;
    if (side === "top") y += distance;
    if (side === "bottom") y -= distance;
  }
  return pair(x, y);
}

function pair(x: number, y: number): string {
  return `${round(x)} ${round(y)}`;
}

/** Rounds to a hundredth, so that the paths stay short. */
function round(value: number): number {
  return Math.round(value * 100) / 100;
}

// ---------------------------------------------------------------------------------------------
// The shape with two round ends

function pillPaths(width: number, height: number): ShapePaths {
  const radius = height / 2;
  const outline = outlineAlong([
    {
      line: null,
      points: [
        [radius, 0],
        [width - radius, 0],
      ],
    },
    { radiusX: radius, radiusY: radius, end: [width - radius, height] },
    { line: null, points: [[radius, height]] },
    { radiusX: radius, radiusY: radius, end: [radius, 0] },
  ]);

  // The dark line is the light one, turned by half a circle around the middle of the block.
  const turned = (x: number, y: number) => pair(width - x, height - y);
  return {
    outline,
    shadow: pillLine(width, height, SHADOW_WIDTH / 2, turned),
    highlight: pillLine(width, height, HIGHLIGHT_WIDTH / 2, pair),
  };
}

/**
 * The line along the left end and the top. It starts 30 degrees below the tip on the left and stops
 * 30 degrees after the top of the right end, so that it does not meet the other line.
 */
function pillLine(
  width: number,
  height: number,
  inset: number,
  toText: (x: number, y: number) => string,
): string {
  const radius = (height - inset) / 2;
  const leftCenter = inset + radius;
  const rightCenter = width - inset - radius;
  const near = radius / 2;
  const far = radius * Math.cos(Math.PI / 6);
  const arcTo = `A${pair(radius, radius)} 0 0 1 `;
  return [
    `M${toText(leftCenter - far, leftCenter + near)}`,
    `${arcTo}${toText(leftCenter, inset)}`,
    `L${toText(rightCenter, inset)}`,
    `${arcTo}${toText(rightCenter + near, leftCenter - far)}`,
  ].join("");
}
