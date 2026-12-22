/**
 * ConstraintLayout, as far as most screens need it: every side of a view can be tied to a side of
 * the parent or of another view. Chains, guidelines and barriers are left out.
 */
import { clamp, parseNumber } from "../resources/numbers";
import type { Insets, Limit } from "../widget";
import { idOf, sortByAnchors, viewsById } from "./anchors";
import { atMost, exactly, fitSize, UNLIMITED } from "./limits";
import { measure, presentChildren, type Container, type LayoutNode } from "./node";
import { MATCH_PARENT } from "./settings";

interface Axis {
  size: "width" | "height";
  minSize: "minWidth" | "minHeight";
  position: "x" | "y";
  start: keyof Insets;
  end: keyof Insets;
  /** The attributes that tie the start to a start or an end, and the end to a start or an end. */
  startToStart: string[];
  startToEnd: string[];
  endToStart: string[];
  endToEnd: string[];
  bias: string;
}

const ACROSS: Axis = {
  size: "width",
  minSize: "minWidth",
  position: "x",
  start: "left",
  end: "right",
  startToStart: ["Start_toStartOf", "Left_toLeftOf"],
  startToEnd: ["Start_toEndOf", "Left_toRightOf"],
  endToStart: ["End_toStartOf", "Right_toLeftOf"],
  endToEnd: ["End_toEndOf", "Right_toRightOf"],
  bias: "Horizontal_bias",
};

const DOWN: Axis = {
  size: "height",
  minSize: "minHeight",
  position: "y",
  start: "top",
  end: "bottom",
  startToStart: ["Top_toTopOf"],
  startToEnd: ["Top_toBottomOf"],
  endToStart: ["Bottom_toTopOf"],
  endToEnd: ["Bottom_toBottomOf"],
  bias: "Vertical_bias",
};

/** Ties the sides of every view to the sides of others, or to its own. */
export const constraintLayout: Container = {
  measure(node, width, height) {
    const heightForAll = roomIn(node, DOWN, height);
    return {
      width: runAxis(node, ACROSS, width, (child, limit) => measure(child, limit, heightForAll)),
      height: runAxis(node, DOWN, height, (child, limit) => {
        measure(child, exactly(child.width), limit);
      }),
    };
  },
  /** The sides are tied to each other, so the measuring has placed the children already. */
  place() {},
};

type MeasureChild = (child: LayoutNode, limit: Limit) => void;

function runAxis(node: LayoutNode, axis: Axis, limit: Limit, measureChild: MeasureChild): number {
  const room = roomIn(node, axis, limit);
  if (limit.mode === "exactly") {
    placeChildren(node, axis, limit.size, room, measureChild);
    return limit.size;
  }
  // The end of the parent is not known yet, so the children first line up from its start.
  const wanted = placeChildren(node, axis, null, room, measureChild);
  const size = fitSize(Math.max(wanted, node.settings[axis.minSize]), limit);
  placeChildren(node, axis, size, room, measureChild);
  return size;
}

/** The limit for a child that is as large as its content. */
function roomIn({ settings: { padding } }: LayoutNode, axis: Axis, limit: Limit): Limit {
  if (limit.mode === "unlimited") return UNLIMITED;
  return atMost(limit.size - padding[axis.start] - padding[axis.end]);
}

/** Returns how large the parent has to be for its children. `size` is `null` when it is not known. */
function placeChildren(
  node: LayoutNode,
  axis: Axis,
  size: number | null,
  room: Limit,
  measureChild: MeasureChild,
): number {
  const { padding } = node.settings;
  const children = presentChildren(node);
  const byId = viewsById(children);
  const placed = new Set<LayoutNode>();
  const parentEnd = size === null ? null : size - padding[axis.end];
  const parentSpace = parentEnd === null ? null : parentEnd - padding[axis.start];

  /** The place of the side that one of these attributes names, or `null`. */
  const anchorSide = (child: LayoutNode, names: string[], isEnd: boolean): number | null => {
    const name = readConstraint(child, names);
    if (name === undefined) return null;
    if (name === "parent") return isEnd ? parentEnd : padding[axis.start];
    const anchor = byId.get(idOf(name));
    if (!anchor || !placed.has(anchor)) return null;
    return anchor[axis.position] + (isEnd ? anchor[axis.size] : 0);
  };

  const sides = [axis.startToStart, axis.startToEnd, axis.endToStart, axis.endToEnd];
  const { order } = sortByAnchors(children, (child) =>
    sides.flatMap((names) => byId.get(idOf(readConstraint(child, names) ?? "")) ?? []),
  );
  let end = padding[axis.start];
  for (const child of order) {
    const { margin, attributes, [axis.size]: wanted } = child.settings;
    const first =
      anchorSide(child, axis.startToStart, false) ?? anchorSide(child, axis.startToEnd, true);
    const last =
      anchorSide(child, axis.endToStart, false) ?? anchorSide(child, axis.endToEnd, true);
    const from = first === null ? null : first + margin[axis.start];
    const to = last === null ? null : last - margin[axis.end];

    if (wanted === 0 && from !== null && to !== null) {
      // The view fills the room between the two sides that it is tied to.
      measureChild(child, exactly(to - from));
    } else {
      measureChild(child, limitFor(wanted, parentSpace, room));
    }

    const ownSize = child[axis.size];
    const bias = clamp(parseNumber(attributes.get(PREFIX + axis.bias)) ?? 0.5, 0, 1, 0.5);
    if (from !== null && to !== null) child[axis.position] = from + (to - from - ownSize) * bias;
    else if (to !== null) child[axis.position] = to - ownSize;
    else child[axis.position] = from ?? padding[axis.start];
    placed.add(child);
    end = Math.max(end, child[axis.position] + ownSize + (last === null ? 0 : margin[axis.end]));
  }
  return end + padding[axis.end];
}

function limitFor(wanted: number, parentSpace: number | null, room: Limit): Limit {
  if (wanted >= 0) return exactly(wanted);
  return wanted === MATCH_PARENT && parentSpace !== null ? exactly(parentSpace) : room;
}

const PREFIX = "app:layout_constraint";

function readConstraint({ settings }: LayoutNode, names: string[]): string | undefined {
  for (const name of names) {
    const value = settings.attributes.get(PREFIX + name);
    if (value !== undefined) return value;
  }
  return undefined;
}
