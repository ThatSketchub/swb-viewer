/** GridLayout: cells in rows, with columns that are as wide as their widest cell. */
import { clamp, parseNumber } from "../resources/numbers";
import type { Limit } from "../widget";
import { align, horizontalAlignment, verticalAlignment } from "./gravity";
import { atMost, exactly, UNLIMITED } from "./limits";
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

const MAX_COLUMNS = 100;

/** Puts the views into rows and columns, which are as large as their largest view. */
export const gridLayout: Container = {
  measure(node, width) {
    const room = width.mode === "unlimited" ? null : width.size - horizontalPadding(node);
    for (const cell of presentChildren(node)) measureCell(cell, room);

    const weights = readWeights(node);
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
    if (room !== null && totalWeight > 0) {
      const free = room - sum(columnWidths(node));
      forEachCell(node, (cell, column) => {
        const share = (free * weights[column]!) / totalWeight;
        if (share !== 0) measure(cell, exactly(cell.width + share), UNLIMITED);
      });
    }
    return {
      width: sum(columnWidths(node)) + horizontalPadding(node),
      height: sum(rowHeights(node)) + verticalPadding(node),
    };
  },
  place(node) {
    const { padding } = node.settings;
    const [widths, heights] = [columnWidths(node), rowHeights(node)];
    forEachCell(node, (cell, column, row) => {
      const { margin, layoutGravity } = cell.settings;
      const [across, down] = [horizontalAlignment(layoutGravity), verticalAlignment(layoutGravity)];
      const left = padding.left + sum(widths.slice(0, column));
      cell.x = left + align(across, widths[column]!, cell.width, margin.left, margin.right);
      cell.y = align(down, heights[row]!, cell.height, margin.top, margin.bottom);
    });
    let top = padding.top;
    const cells = presentChildren(node);
    heights.forEach((height, row) => {
      for (const cell of cells.slice(row * widths.length, (row + 1) * widths.length)) cell.y += top;
      top += height;
    });
  },
};

function measureCell(cell: LayoutNode, room: number | null): void {
  const { width, height } = cell.settings;
  const free: Limit = room === null ? UNLIMITED : atMost(room - horizontalMargin(cell));
  measure(cell, width >= 0 ? exactly(width) : free, height >= 0 ? exactly(height) : UNLIMITED);
}

function columnCount({ settings: { attributes }, children }: LayoutNode): number {
  const written = parseNumber(
    attributes.get("android:columnCount") ?? attributes.get("app:columnCount"),
  );
  return Math.round(clamp(written ?? children.length, 1, MAX_COLUMNS));
}

function forEachCell(
  node: LayoutNode,
  visit: (cell: LayoutNode, column: number, row: number) => void,
): void {
  const count = columnCount(node);
  presentChildren(node).forEach((cell, index) =>
    visit(cell, index % count, Math.floor(index / count)),
  );
}

/** How much of the free room every column gets. */
function readWeights(node: LayoutNode): number[] {
  const weights = Array.from({ length: columnCount(node) }, () => 0);
  forEachCell(node, ({ settings: { attributes } }, column) => {
    const written =
      attributes.get("android:layout_columnWeight") ?? attributes.get("app:layout_columnWeight");
    weights[column] = Math.max(weights[column]!, parseNumber(written) ?? 0);
  });
  return weights;
}

function columnWidths(node: LayoutNode): number[] {
  const widths = Array.from({ length: columnCount(node) }, () => 0);
  forEachCell(node, (cell, column) => {
    widths[column] = Math.max(widths[column]!, cell.width + horizontalMargin(cell));
  });
  return widths;
}

function rowHeights(node: LayoutNode): number[] {
  const heights: number[] = [];
  forEachCell(node, (cell, _column, row) => {
    heights[row] = Math.max(heights[row] ?? 0, cell.height + verticalMargin(cell));
  });
  return heights;
}

function sum(numbers: number[]): number {
  return numbers.reduce((total, number) => total + number, 0);
}
