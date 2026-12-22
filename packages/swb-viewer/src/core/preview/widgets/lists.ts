/** Lists and grids. An app fills them with its code, so the viewer shows a few sample items. */
import type { CssColor, Shape } from "../types";
import type { Limit, Size, Widget, WidgetInput } from "../widget";
import { attribute, numberAttribute, sizeAttribute } from "./attributes";
import { drawChosenBackground } from "./background";
import { areaInside, CENTER_LEFT, fill, fit, paddingOf, type Area } from "./box";
import { drawLabel, type LabelStyle } from "./label";
import { rectangle } from "./shapes";
import { themeOf } from "./theme";

/** The items that a list shows, and how it arranges them. */
export interface ListItems {
  /** The key of the layout that the author made for one item, such as `row.xml`. */
  layout: string | null;
  count: number;
  /** How many items stand beside each other. */
  columns: number;
  /** Whether the items stand in one row that people move to the side. */
  isHorizontal: boolean;
  /** The free room between two columns and between two rows, in dp. */
  columnGap: number;
  rowGap: number;
  /** The color of the line between two rows. `null` when there is no line. */
  divider: CssColor | null;
}

/** A list, which also tells where its rows stand. */
export interface ListWidget extends Widget {
  items(input: WidgetInput): ListItems;
}

type ListKind = "list" | "grid" | "recycler";

const ROWS_IN_A_LIST = 3;
const ROWS_IN_A_GRID = 2;
const MOST_COLUMNS = 12;
const STANDARD_COLUMNS = 3;

function listItemsOf(input: WidgetInput, kind: ListKind): ListItems {
  const layout = itemLayout(input);
  const isHorizontal = attribute(input, "android:orientation") === "horizontal";
  if (kind === "list") {
    const gap = sizeAttribute(input, "android:dividerHeight") ?? input.view.dividerHeight;
    return {
      layout,
      count: ROWS_IN_A_LIST,
      columns: 1,
      isHorizontal: false,
      columnGap: 0,
      rowGap: Math.max(0, gap),
      divider: dividerColor(input),
    };
  }
  const columns = kind === "grid" ? gridColumns(input) : spanCount(input);
  return {
    layout,
    count: columns * (columns > 1 ? ROWS_IN_A_GRID : ROWS_IN_A_LIST),
    columns,
    isHorizontal: kind === "recycler" && isHorizontal,
    columnGap: sizeAttribute(input, "android:horizontalSpacing") ?? 0,
    rowGap: sizeAttribute(input, "android:verticalSpacing") ?? 0,
    divider: null,
  };
}

function itemLayout({ view, context }: WidgetInput): string | null {
  const name = view.customView.trim();
  if (name === "" || name.toLowerCase() === "none") return null;
  const key = `${name.replace(/\.xml$/, "")}.xml`;
  return Object.hasOwn(context.project.layouts, key) ? key : null;
}

function dividerColor(input: WidgetInput): CssColor | null {
  const typed = attribute(input, "android:divider");
  if (typed === "@null") return null;
  const isDark = themeOf(input.context).isDark;
  return (typed && input.context.color(typed)) || (isDark ? "#ffffff1f" : "#0000001f");
}

function gridColumns(input: WidgetInput): number {
  return columnCount(numberAttribute(input, "android:numColumns") ?? STANDARD_COLUMNS);
}

function spanCount(input: WidgetInput): number {
  const isGrid = attribute(input, "app:layoutManager")?.includes("Grid") ?? false;
  return columnCount(numberAttribute(input, "app:spanCount") ?? (isGrid ? 2 : 1));
}

function columnCount(count: number): number {
  return Math.max(1, Math.min(MOST_COLUMNS, Math.round(count)));
}

/** Rows below each other, with a line between them. */
export const listView = listWidget("list");

/** Rows with several columns. */
export const gridView = listWidget("grid");

/** Rows, columns or one line, as its layout manager says. */
export const recyclerView = listWidget("recycler");

const ONE_LINE = 48;
const TWO_LINES = 64;
const SIDE_ITEM_WIDTH = 160;

function listWidget(kind: ListKind): ListWidget {
  return {
    items: (input) => listItemsOf(input, kind),
    measure: (input, width, height) => measureList(input, kind, width, height),
    draw: (input, width, height) => {
      const area = areaInside(width, height, paddingOf(input));
      return [
        ...drawChosenBackground(input, width, height),
        ...drawItems(input, listItemsOf(input, kind), area),
      ];
    },
  };
}

function measureList(input: WidgetInput, kind: ListKind, width: Limit, height: Limit): Size {
  const items = listItemsOf(input, kind);
  const { top, bottom } = paddingOf(input);
  // Without a limit, a list in a scrolling view only measures its first item.
  const isCollapsed = kind !== "recycler" && height.mode === "unlimited";
  const rows = isCollapsed || items.isHorizontal ? 1 : Math.ceil(items.count / items.columns);
  const content = rows * itemHeight(items) + (rows - 1) * items.rowGap;
  return { width: fill(width, 240), height: fit(content + top + bottom, height) };
}

function itemHeight({ layout }: ListItems): number {
  return layout === null ? ONE_LINE : TWO_LINES;
}

function drawItems(input: WidgetInput, items: ListItems, area: Area): Shape[] {
  const height = itemHeight(items);
  const columnWidth = items.isHorizontal
    ? SIDE_ITEM_WIDTH
    : (area.width - (items.columns - 1) * items.columnGap) / items.columns;
  if (columnWidth <= 0) return [];

  const shapes: Shape[] = [];
  for (let index = 0; index < items.count; index++) {
    const column = items.isHorizontal ? index : index % items.columns;
    const row = items.isHorizontal ? 0 : Math.floor(index / items.columns);
    const place = {
      x: area.x + column * (columnWidth + items.columnGap),
      y: area.y + row * (height + items.rowGap),
      width: columnWidth,
      height,
    };
    if (!isHalfVisible(place, area)) continue;
    if (row > 0 && column === 0 && items.divider && items.rowGap > 0) {
      const line = {
        x: area.x,
        y: place.y - items.rowGap,
        width: area.width,
        height: items.rowGap,
      };
      shapes.push(rectangle(line, { fill: items.divider }));
    }
    shapes.push(...drawItem(input, items, place, index));
  }
  return shapes;
}

function isHalfVisible(place: Area, area: Area): boolean {
  const middle = { x: place.x + place.width / 2, y: place.y + place.height / 2 };
  return middle.x <= area.x + area.width + 0.5 && middle.y <= area.y + area.height + 0.5;
}

/** One item with its number, and the name of the author's layout below it. */
function drawItem(input: WidgetInput, { layout }: ListItems, place: Area, index: number): Shape[] {
  const { color } = themeOf(input.context);
  const inset = Math.min(16, place.width / 8);
  const text = { ...place, x: place.x + inset, width: Math.max(0, place.width - inset * 2) };
  const title: LabelStyle = {
    size: 16,
    color: color("textColorPrimary"),
    placement: CENTER_LEFT,
  };
  const name = `Item ${index + 1}`;
  if (layout === null) return drawLabel(input.context, name, text, title);

  const subtitle: LabelStyle = { ...title, size: 14, color: color("textColorSecondary") };
  return [
    ...drawLabel(input.context, name, { ...text, y: place.y + 10, height: 22 }, title),
    ...drawLabel(input.context, layout, { ...text, y: place.y + 33, height: 20 }, subtitle),
  ];
}
