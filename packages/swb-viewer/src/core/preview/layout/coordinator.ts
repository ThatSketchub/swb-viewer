/** CoordinatorLayout: a FrameLayout in which the content starts below the app bar. */
import type { Limit } from "../widget";
import { idOf } from "./anchors";
import { placeByGravity } from "./frame";
import { align, horizontalAlignment, parseGravity, verticalAlignment } from "./gravity";
import { atMost, childLimit, exactly } from "./limits";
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

/** The views lie on each other, except for the content below the app bar. */
export const coordinatorLayout: Container = {
  measure(node, width, height) {
    const children = presentChildren(node);
    const bar = findAppBar(children);
    // The size of the bar decides how much room is left for the content below it.
    const size = { width: 0, height: 0 };
    for (const child of bar ? [bar, ...children.filter((other) => other !== bar)] : children) {
      const usedWidth = horizontalPadding(node) + horizontalMargin(child);
      const usedHeight = verticalPadding(node) + verticalMargin(child);
      const { width: wantedWidth, height: wantedHeight } = child.settings;
      const room = bar && isBelowBar(child) ? roomBelow(bar, height, wantedHeight) : null;
      measure(
        child,
        childLimit(width, usedWidth, wantedWidth),
        room ?? childLimit(height, usedHeight, wantedHeight),
      );
      size.width = Math.max(size.width, child.width + usedWidth);
      size.height = Math.max(size.height, child.height + usedHeight);
    }
    return size;
  },
  place(node) {
    placeByGravity(node);
    const children = presentChildren(node);
    const bar = findAppBar(children);
    for (const child of children) {
      if (bar && isBelowBar(child)) child.y += bar.y + bar.height - node.settings.padding.top;
    }
    for (const child of children) placeAtAnchor(node, child, children);
  },
};

function findAppBar(children: LayoutNode[]): LayoutNode | undefined {
  return children.find((child) => child.label === "AppBarLayout");
}

function isBelowBar({ settings }: LayoutNode): boolean {
  return /appbar_scrolling_view_behavior|ScrollingViewBehavior/.test(
    settings.attributes.get("app:layout_behavior") ?? "",
  );
}

/** The content can be higher than the room below the bar, because the bar can move away. */
function roomBelow(bar: LayoutNode, height: Limit, wanted: number): Limit | null {
  if (height.mode === "unlimited" || wanted >= 0) return null;
  const room = height.size - bar.height + scrollRange(bar);
  return wanted === MATCH_PARENT ? exactly(room) : atMost(room);
}

/** How far the bar moves out of the screen while somebody scrolls. */
function scrollRange(bar: LayoutNode): number {
  let range = 0;
  for (const child of presentChildren(bar)) {
    const flags = child.settings.attributes.get("app:layout_scrollFlags") ?? "";
    if (!/\bscroll\b/.test(flags)) break;
    range += child.height + verticalMargin(child);
    if (flags.includes("exitUntilCollapsed")) return range - collapsedHeight(child);
  }
  return range;
}

/** A bar that folds up stays as high as the toolbar in it. */
function collapsedHeight(node: LayoutNode): number {
  const toolbar = node.children.find((child) => child.label.endsWith("Toolbar"));
  return Math.max(node.settings.minHeight, toolbar?.height ?? 0);
}

/** Puts a view such as a floating action button on the edge of another view. */
function placeAtAnchor(node: LayoutNode, child: LayoutNode, siblings: LayoutNode[]): void {
  const { attributes, layoutGravity, margin } = child.settings;
  const name = attributes.get("app:layout_anchor");
  if (name === undefined) return;
  const id = idOf(name);
  const anchor = siblings.find((sibling) => sibling !== child && hasView(sibling, id));
  if (!anchor) return;

  const edge = parseGravity(attributes.get("app:layout_anchorGravity") ?? "");
  const x = anchor.x + align(horizontalAlignment(edge), anchor.width, 0, 0, 0);
  const y = anchor.y + align(verticalAlignment(edge), anchor.height, 0, 0, 0);
  // Without a gravity of its own, the middle of the view goes to that point.
  const [across, down] = layoutGravity
    ? [horizontalAlignment(layoutGravity), verticalAlignment(layoutGravity)]
    : (["center", "center"] as const);
  const before = { center: 0.5, end: 0, start: 1, fill: 1 };
  const left = x - child.width * before[across ?? "start"];
  const top = y - child.height * before[down ?? "start"];
  child.x = keepInside(left, node.width - child.width, margin.left, margin.right);
  child.y = keepInside(top, node.height - child.height, margin.top, margin.bottom);
}

/** Whether it is the view with this id. The toolbar of a screen counts as the bar around it. */
function hasView({ id, label, children }: LayoutNode, wanted: string): boolean {
  if (id === wanted) return true;
  return label === "AppBarLayout" && children.some((child) => child.id === wanted);
}

function keepInside(position: number, room: number, before: number, after: number): number {
  return Math.max(before, Math.min(position, room - after));
}
