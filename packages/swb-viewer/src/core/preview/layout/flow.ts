/** Views in lines that wrap like words, as in a ChipGroup and a FlexboxLayout. */
import { parseDimension, parseNumber } from "../resources/numbers";
import { childLimit, exactly, UNLIMITED } from "./limits";
import {
  horizontalMargin,
  horizontalPadding,
  measure,
  presentChildren,
  verticalMargin,
  verticalPadding,
  type Container,
  type LayoutNode,
} from "./node";
import { MATCH_PARENT } from "./settings";

interface FlowStyle {
  wraps: boolean;
  /** Whether views get smaller when a line is too long. */
  shrinks: boolean;
  gapX: number;
  gapY: number;
  /** Where the views stand in the room that is left, across and down. */
  justify: string;
  alignItems: string;
}

/** Puts chips into lines, with the gaps that the author chose. */
export const chipGroup: Container = createFlow(({ settings: { attributes } }) => {
  const gap = (name: string) =>
    parseDimension(attributes.get(`app:${name}`) ?? attributes.get("app:chipSpacing"));
  return {
    wraps: attributes.get("app:singleLine") !== "true",
    shrinks: false,
    gapX: gap("chipSpacingHorizontal") ?? 8,
    gapY: gap("chipSpacingVertical") ?? 0,
    justify: "flex_start",
    alignItems: "flex_start",
  };
});

/** Puts views into a line, or into several ones, and shares the room that is left. */
export const flexboxLayout: Container = createFlow(({ settings: { attributes } }) => ({
  wraps: attributes.get("app:flexWrap") === "wrap",
  shrinks: true,
  gapX: 0,
  gapY: 0,
  justify: attributes.get("app:justifyContent") ?? "flex_start",
  alignItems: attributes.get("app:alignItems") ?? "stretch",
}));

function createFlow(styleOf: (node: LayoutNode) => FlowStyle): Container {
  return {
    measure(node, width, height) {
      const style = styleOf(node);
      const room = width.mode === "unlimited" ? Infinity : width.size - horizontalPadding(node);
      for (const child of presentChildren(node)) {
        const usedWidth = horizontalPadding(node) + horizontalMargin(child);
        const usedHeight = verticalPadding(node) + verticalMargin(child);
        const { width: wantedWidth, height: wantedHeight } = child.settings;
        measure(
          child,
          childLimit(width, usedWidth, wantedWidth),
          // Several lines share the height, so no child can fill it.
          wantedHeight === MATCH_PARENT ? UNLIMITED : childLimit(height, usedHeight, wantedHeight),
        );
      }

      const lines = splitIntoLines(node, style, room);
      let longest = 0;
      let total = (lines.length - 1) * style.gapY;
      for (const line of lines) {
        if (Number.isFinite(room)) fitLine(line, style, room);
        longest = Math.max(longest, lineLength(line, style));
        total += lineHeight(line);
      }
      return {
        width: longest + horizontalPadding(node),
        height: Math.max(0, total) + verticalPadding(node),
      };
    },
    place(node) {
      const style = styleOf(node);
      const { padding } = node.settings;
      const room = node.width - horizontalPadding(node);
      let y = padding.top;
      for (const line of splitIntoLines(node, style, room)) {
        const height = lineHeight(line);
        const { start, gap } = spread(style.justify, room - lineLength(line, style), line.length);
        let x = padding.left + start;
        for (const child of line) {
          const { margin } = child.settings;
          child.x = x + margin.left;
          const free = height - child.height - verticalMargin(child);
          child.y = y + margin.top + free * (ALIGNMENTS.get(style.alignItems) ?? 0);
          x += child.width + horizontalMargin(child) + style.gapX + gap;
        }
        y += height + style.gapY;
      }
    },
  };
}

/** The part of the free room that comes before the view. */
const ALIGNMENTS: ReadonlyMap<string, number> = new Map([
  ["center", 0.5],
  ["flex_end", 1],
]);

function splitIntoLines(node: LayoutNode, { wraps, gapX }: FlowStyle, room: number) {
  const lines: LayoutNode[][] = [];
  let line: LayoutNode[] = [];
  let used = 0;
  for (const child of presentChildren(node)) {
    const size = child.width + horizontalMargin(child);
    if (line.length === 0 || (wraps && used + size > room + 0.01)) {
      line = [];
      lines.push(line);
      used = 0;
    }
    line.push(child);
    used += size + gapX;
  }
  return lines;
}

/** Makes the views of a line larger or smaller until it is as long as the room. */
function fitLine(line: LayoutNode[], style: FlowStyle, room: number): void {
  const free = room - lineLength(line, style);
  const isTooLong = free < -0.01;
  if (isTooLong && !style.shrinks) return;
  const factors = line.map(({ width, settings: { attributes } }) =>
    isTooLong
      ? width * (parseNumber(attributes.get("app:layout_flexShrink")) ?? 1)
      : (parseNumber(attributes.get("app:layout_flexGrow")) ?? 0),
  );
  const total = factors.reduce((sum, factor) => sum + factor, 0);
  if (!(total > 0)) return;
  line.forEach((child, index) => {
    const change = (free * factors[index]!) / total;
    if (change !== 0) measure(child, exactly(child.width + change), exactly(child.height));
  });
}

function lineLength(line: LayoutNode[], { gapX }: FlowStyle): number {
  const sizes = line.reduce((sum, child) => sum + child.width + horizontalMargin(child), 0);
  return sizes + Math.max(0, line.length - 1) * gapX;
}

function lineHeight(line: LayoutNode[]): number {
  return Math.max(0, ...line.map((child) => child.height + verticalMargin(child)));
}

/** Where a line starts, and the room between its views besides the usual gap. */
function spread(justify: string, free: number, count: number): { start: number; gap: number } {
  if (free <= 0) return { start: 0, gap: 0 };
  switch (justify) {
    case "center":
      return { start: free / 2, gap: 0 };
    case "flex_end":
      return { start: free, gap: 0 };
    case "space_between":
      return { start: 0, gap: count > 1 ? free / (count - 1) : 0 };
    case "space_around":
      return { start: free / count / 2, gap: free / count };
    case "space_evenly":
      return { start: free / (count + 1), gap: free / (count + 1) };
    default:
      return { start: 0, gap: 0 };
  }
}
