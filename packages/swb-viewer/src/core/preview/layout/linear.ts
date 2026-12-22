/** LinearLayout: views one after the other, in a row or in a column. */
import type { Insets, Limit, Size } from "../widget";
import { align, horizontalAlignment, verticalAlignment, type Alignment } from "./gravity";
import { childLimit, exactly, fitSize } from "./limits";
import { baselineOf, measure, presentChildren, type Container, type LayoutNode } from "./node";
import { MATCH_PARENT, WRAP_CONTENT } from "./settings";

/** The direction in which the views follow each other, and the names of everything along it. */
interface Direction {
  size: keyof Size;
  minSize: "minWidth" | "minHeight";
  start: keyof Insets;
  end: keyof Insets;
  position: "x" | "y";
  alignment(gravity: number): Alignment;
}

const ACROSS: Direction = {
  size: "width",
  minSize: "minWidth",
  start: "left",
  end: "right",
  position: "x",
  alignment: horizontalAlignment,
};

const DOWN: Direction = {
  size: "height",
  minSize: "minHeight",
  start: "top",
  end: "bottom",
  position: "y",
  alignment: verticalAlignment,
};

/** Without an orientation, a LinearLayout is a row. */
export const linearLayout: Container = createLinearLayout("horizontal");

/** A RadioGroup is a LinearLayout that is a column when nothing else was said. */
export const verticalLayout: Container = createLinearLayout("vertical");

function createLinearLayout(standard: "horizontal" | "vertical"): Container {
  const isRow = (node: LayoutNode) => (node.settings.orientation ?? standard) === "horizontal";
  return {
    measure(node, width, height) {
      if (isRow(node)) {
        const { along, across } = measureLine(node, ACROSS, DOWN, width, height);
        return { width: along, height: across };
      }
      const { along, across } = measureLine(node, DOWN, ACROSS, height, width);
      return { width: across, height: along };
    },
    place(node) {
      if (isRow(node)) placeLine(node, ACROSS, DOWN);
      else placeLine(node, DOWN, ACROSS);
    },
  };
}

function measureLine(
  node: LayoutNode,
  main: Direction,
  cross: Direction,
  mainLimit: Limit,
  crossLimit: Limit,
): { along: number; across: number } {
  const children = presentChildren(node);
  const measureChild = (child: LayoutNode, limit: Limit) => {
    const used = paddingAlong(node, cross) + marginAlong(child, cross);
    measureAlong(child, main, limit, childLimit(crossLimit, used, child.settings[cross.size]));
  };

  const first = measureInOrder(node, children, main, mainLimit, measureChild);
  const wanted = Math.max(first.total, node.settings[main.minSize]);
  const along = fitSize(wanted, mainLimit);
  if (first.totalWeight > 0) {
    shareRoom(node, children, main, along - first.total + first.lent, first, measureChild);
  }

  const across = widestChild(children, cross, crossLimit) + paddingAlong(node, cross);
  if (crossLimit.mode !== "exactly") {
    const final = fitSize(Math.max(across, node.settings[cross.minSize]), crossLimit);
    stretchChildren(node, children, main, cross, final);
  }
  return { along, across };
}

interface FirstMeasurement {
  /** The room for all children, their margins and the padding. */
  total: number;
  totalWeight: number;
  /** The part of `total` that went to children that only want a share of what is left. */
  lent: number;
}

/** Gives every child the room that the ones before it left, until one of them has a weight. */
function measureInOrder(
  node: LayoutNode,
  children: LayoutNode[],
  main: Direction,
  mainLimit: Limit,
  measureChild: (child: LayoutNode, limit: Limit) => void,
): FirstMeasurement {
  const padding = paddingAlong(node, main);
  let used = 0;
  let totalWeight = 0;
  let lent = 0;
  for (const child of children) {
    const { weight, [main.size]: wanted } = child.settings;
    const margin = marginAlong(child, main);
    const wantsShare = weight > 0 && wanted === 0;
    totalWeight += weight;
    used += margin;
    // Its size comes from the room that is left in the end, so there is nothing to measure yet.
    if (wantsShare && mainLimit.mode === "exactly") continue;

    const taken = totalWeight === 0 ? used : margin;
    measureChild(child, childLimit(mainLimit, padding + taken, wantsShare ? WRAP_CONTENT : wanted));
    used += child[main.size];
    if (wantsShare) lent += child[main.size];
  }
  return { total: used + padding, totalWeight, lent };
}

/** Hands out the room that is left by weight. The room can be negative: then views shrink. */
function shareRoom(
  node: LayoutNode,
  children: LayoutNode[],
  main: Direction,
  room: number,
  { totalWeight }: FirstMeasurement,
  measureChild: (child: LayoutNode, limit: Limit) => void,
): void {
  let roomLeft = room;
  let weightLeft = node.settings.weightSum > 0 ? node.settings.weightSum : totalWeight;
  for (const child of children) {
    const { weight, [main.size]: wanted } = child.settings;
    if (weight === 0) continue;
    // More weight than the sum allows would make the shares grow without end.
    const share = Math.abs(weightLeft) < 1e-6 ? 0 : (weight * roomLeft) / weightLeft;
    roomLeft -= share;
    weightLeft -= weight;
    measureChild(child, exactly(wanted === 0 ? share : child[main.size] + share));
  }
}

/** The room that the children need across the line, without the padding. */
function widestChild(children: LayoutNode[], cross: Direction, crossLimit: Limit): number {
  const fillsParent = (child: LayoutNode) => child.settings[cross.size] === MATCH_PARENT;
  // Children that fill the parent do not decide how large it is, unless all of them do.
  const areSomeIgnored = crossLimit.mode !== "exactly" && !children.every(fillsParent);
  return children.reduce((widest, child) => {
    const size = areSomeIgnored && fillsParent(child) ? 0 : child[cross.size];
    return Math.max(widest, size + marginAlong(child, cross));
  }, 0);
}

/** Children that fill the parent get its real size, now that it is known. */
function stretchChildren(
  node: LayoutNode,
  children: LayoutNode[],
  main: Direction,
  cross: Direction,
  size: number,
): void {
  for (const child of children) {
    if (child.settings[cross.size] !== MATCH_PARENT) continue;
    const room = size - paddingAlong(node, cross) - marginAlong(child, cross);
    measureAlong(child, main, exactly(child[main.size]), exactly(room));
  }
}

function placeLine(node: LayoutNode, main: Direction, cross: Direction): void {
  const children = presentChildren(node);
  const { padding, gravity } = node.settings;
  const total = children.reduce(
    (sum, child) => sum + child[main.size] + marginAlong(child, main),
    0,
  );
  const room = node[main.size] - paddingAlong(node, main);
  let position = padding[main.start] + align(main.alignment(gravity), room, total, 0, 0);
  for (const child of children) {
    const { margin } = child.settings;
    position += margin[main.start];
    child[main.position] = position;
    position += child[main.size] + margin[main.end];
  }

  if (main === ACROSS) {
    placeInRow(node, children);
    return;
  }
  const crossRoom = node.width - paddingAlong(node, cross);
  for (const child of children) {
    const { margin, layoutGravity } = child.settings;
    const alignment = horizontalAlignment(layoutGravity || gravity);
    child.x = padding.left + align(alignment, crossRoom, child.width, margin.left, margin.right);
  }
}

/** Sets the height at which the children of a row stand. Texts stand on one line. */
function placeInRow(node: LayoutNode, children: LayoutNode[]): void {
  const { padding } = node.settings;
  const room = node.height - paddingAlong(node, DOWN);
  const standard = verticalAlignment(node.settings.gravity) ?? "start";
  const alignmentOf = ({ settings: { layoutGravity } }: LayoutNode) =>
    layoutGravity ? verticalAlignment(layoutGravity) : standard;

  let above = 0;
  let below = 0;
  for (const child of children) {
    const baseline = baselineOf(child);
    if (baseline === null) continue;
    const alignment = alignmentOf(child);
    if (alignment === "start") above = Math.max(above, baseline);
    if (alignment === "end") {
      below = Math.max(below, child.height + marginAlong(child, DOWN) - baseline);
    }
  }

  for (const child of children) {
    const { margin, height } = child.settings;
    const alignment = alignmentOf(child);
    const baseline = height === MATCH_PARENT ? null : baselineOf(child);
    // Android forgets the margin of a child whose own gravity only speaks about left and right.
    const isMarginLost = alignment === null || alignment === "fill";
    child.y =
      padding.top +
      (isMarginLost ? 0 : align(alignment, room, child.height, margin.top, margin.bottom));
    if (baseline === null) continue;
    if (alignment === "start") child.y += above - baseline;
    if (alignment === "end") child.y -= below - (child.height - baseline);
  }
}

function measureAlong(
  child: LayoutNode,
  main: Direction,
  mainLimit: Limit,
  crossLimit: Limit,
): void {
  if (main === ACROSS) measure(child, mainLimit, crossLimit);
  else measure(child, crossLimit, mainLimit);
}

function marginAlong({ settings }: LayoutNode, { start, end }: Direction): number {
  return settings.margin[start] + settings.margin[end];
}

function paddingAlong({ settings }: LayoutNode, { start, end }: Direction): number {
  return settings.padding[start] + settings.padding[end];
}
