/** A list that shows a layout of the project for each of its items. */
import type { Shape } from "../types";
import type { ListItems } from "../widgets";
import type { Limit } from "../widget";
import { atMost, exactly, fitSize, UNLIMITED } from "./limits";
import {
  horizontalPadding,
  measure,
  verticalPadding,
  type Container,
  type LayoutNode,
} from "./node";
import { MATCH_PARENT, WRAP_CONTENT } from "./settings";

/** How a list places its items. */
export type ListArrangement = Omit<ListItems, "layout">;

/** What sets a ListView and a GridView apart from a RecyclerView. */
export interface OldList {
  /** The room for the shadow at the top and at the bottom, in dp. */
  fadingEdge: number;
}

/** A ListView whose width has no limit keeps this room for its scroll bar. */
const SCROLL_BAR = 4;

/** `oldList` is `null` for a RecyclerView. */
export function createListLayout(items: ListArrangement, oldList: OldList | null): Container {
  return items.isHorizontal ? createRow(items) : createRows(items, oldList);
}

function createRows(
  { columns, columnGap, rowGap }: ListArrangement,
  oldList: OldList | null,
): Container {
  const rowsOf = ({ children }: LayoutNode) =>
    Array.from({ length: Math.ceil(children.length / columns) }, (_, row) =>
      children.slice(row * columns, (row + 1) * columns),
    );
  const heightOf = (row: LayoutNode[]) => Math.max(0, ...row.map((item) => item.height));
  const contentHeight = (rows: LayoutNode[][]) =>
    Math.max(
      0,
      rows.reduce((total, row) => total + heightOf(row) + rowGap, -rowGap),
    );
  const columnWidth = (node: LayoutNode, width: number) =>
    (width - horizontalPadding(node) - (columns - 1) * columnGap) / columns;

  /** Returns the width of the widest item. */
  const measureItems = (node: LayoutNode, height: Limit, widthOf: (item: LayoutNode) => Limit) => {
    const fullHeight =
      height.mode === "exactly" ? exactly(height.size - verticalPadding(node)) : UNLIMITED;
    for (const item of node.children) {
      const isFull = item.settings.height === MATCH_PARENT;
      measure(item, widthOf(item), isFull ? fullHeight : UNLIMITED);
    }
    return Math.max(0, ...node.children.map((item) => item.width));
  };
  /** Only a RecyclerView lets a row be narrower than its column. */
  const inColumn = (width: number) => (item: LayoutNode) =>
    oldList || item.settings.width !== WRAP_CONTENT ? exactly(width) : atMost(width);

  return {
    measure(node, width, height) {
      const widthFor = (widest: number) => widest * columns + horizontalPadding(node);
      const size = { width: 0, height: 0 };
      if (width.mode === "unlimited") {
        const widest = measureItems(node, height, () => UNLIMITED);
        size.width = widthFor(widest) + (oldList ? SCROLL_BAR : 0);
      } else {
        const room = columnWidth(node, width.size);
        size.width = width.size;
        if (width.mode === "atMost" && !oldList) {
          // A RecyclerView is as wide as its widest item, and then the others get that width, too.
          const widest = measureItems(node, height, () => atMost(room));
          size.width = widthFor(widest);
          measureItems(node, height, inColumn(widest));
        } else {
          measureItems(node, height, inColumn(room));
        }
      }

      const isShort = oldList !== null && height.mode === "unlimited";
      const rows = rowsOf(node);
      const content = contentHeight(isShort ? rows.slice(0, 1) : rows);
      size.height = content + verticalPadding(node) + (isShort ? oldList.fadingEdge * 2 : 0);
      return size;
    },
    place(node) {
      const { padding } = node.settings;
      const step = columnWidth(node, node.width) + columnGap;
      let y = padding.top;
      for (const row of rowsOf(node)) {
        row.forEach((item, column) => {
          item.x = padding.left + column * step;
          item.y = y;
        });
        y += heightOf(row) + rowGap;
      }
    },
  };
}

function createRow({ columnGap }: ListArrangement): Container {
  return {
    measure(node, width, height) {
      const roomDown = height.mode === "unlimited" ? null : height.size - verticalPadding(node);
      for (const item of node.children) {
        const { width: wantedWidth, height: wantedHeight } = item.settings;
        const isLimited = width.mode !== "unlimited" && wantedWidth !== WRAP_CONTENT;
        const isFull = height.mode === "exactly" && wantedHeight === MATCH_PARENT;
        measure(
          item,
          isLimited ? exactly(width.size - horizontalPadding(node)) : UNLIMITED,
          roomDown === null ? UNLIMITED : isFull ? exactly(roomDown) : atMost(roomDown),
        );
      }

      const highest = Math.max(0, ...node.children.map((item) => item.height));
      const content = node.children.reduce((sum, item) => sum + item.width + columnGap, -columnGap);
      if (height.mode !== "exactly") {
        // The highest item decides how high the list is, and the ones that fill it follow.
        for (const item of node.children) {
          if (item.settings.height !== MATCH_PARENT) continue;
          measure(item, exactly(item.width), exactly(highest));
        }
      }
      const wanted = Math.max(0, content) + horizontalPadding(node);
      return { width: fitSize(wanted, width), height: highest + verticalPadding(node) };
    },
    place(node) {
      const { padding } = node.settings;
      let x = padding.left;
      for (const child of node.children) {
        child.x = x;
        child.y = padding.top;
        x += child.width + columnGap;
      }
    },
  };
}

/** The lines between the rows, which move together with them. */
export function drawDividers(node: LayoutNode, { rowGap, divider }: ListArrangement): Shape[] {
  if (!divider || rowGap <= 0) return [];
  return node.children.slice(0, -1).map(({ x, y, width, height }) => ({
    kind: "rect",
    x,
    y: y + height,
    width,
    height: rowGap,
    fill: divider,
  }));
}
