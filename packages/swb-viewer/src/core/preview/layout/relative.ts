/** RelativeLayout: every view says where it stands from the sides of the parent and other views. */
import type { Insets, Limit } from "../widget";
import { idOf, sortByAnchors, viewsById } from "./anchors";
import { align, horizontalAlignment, verticalAlignment, type Alignment } from "./gravity";
import { atMost, exactly, fitSize, UNLIMITED } from "./limits";
import {
  baselineOf,
  isGone,
  measure,
  presentChildren,
  verticalMargin,
  verticalPadding,
  type Container,
  type LayoutNode,
} from "./node";
import { MATCH_PARENT } from "./settings";

/** One direction. The rules are the same in both of them and only have other names. */
interface Axis {
  size: "width" | "height";
  minSize: "minWidth" | "minHeight";
  position: "x" | "y";
  start: keyof Insets;
  end: keyof Insets;
  alignment(gravity: number): Alignment;
  /** The attributes for each rule, without `android:layout_`. The first one that is there counts. */
  before: string[];
  after: string[];
  alignStart: string[];
  alignEnd: string[];
  parentStart: string[];
  parentEnd: string[];
  center: string[];
}

const ACROSS: Axis = {
  size: "width",
  minSize: "minWidth",
  position: "x",
  start: "left",
  end: "right",
  alignment: horizontalAlignment,
  before: ["toStartOf", "toLeftOf"],
  after: ["toEndOf", "toRightOf"],
  alignStart: ["alignStart", "alignLeft"],
  alignEnd: ["alignEnd", "alignRight"],
  parentStart: ["alignParentStart", "alignParentLeft"],
  parentEnd: ["alignParentEnd", "alignParentRight"],
  center: ["centerInParent", "centerHorizontal"],
};

const DOWN: Axis = {
  size: "height",
  minSize: "minHeight",
  position: "y",
  start: "top",
  end: "bottom",
  alignment: verticalAlignment,
  before: ["above"],
  after: ["below"],
  alignStart: ["alignTop"],
  alignEnd: ["alignBottom"],
  parentStart: ["alignParentTop"],
  parentEnd: ["alignParentBottom"],
  center: ["centerInParent", "centerVertical"],
};

const BASELINE = ["alignBaseline"];

/** Every view names the views or the sides that it stands next to. */
export const relativeLayout: Container = {
  measure(node, width, height) {
    const byId = viewsById(node.children);
    const pass = { node, byId };

    // The heights are not known yet, so this pass measures with a first guess of them.
    const across = runPass(pass, ACROSS, width, (child, limit) => {
      measure(child, limit, guessHeight(node, child, height));
    });
    const down = runPass(pass, DOWN, height, (child, limit) => {
      const { start, end } = across.places.get(child)!;
      measure(child, exactly(end - start), limit);
    });
    return { width: across.size, height: down.size };
  },
  /** The two passes have placed the children already, because sizes and places depend on each other. */
  place() {},
  /** The first line of text in the view that is nearest to the top, without its distance from there. */
  baseline(node) {
    const [first] = presentChildren(node).sort((a, b) => a.y - b.y || a.x - b.x);
    return first ? baselineOf(first) : null;
  },
};

interface Family {
  node: LayoutNode;
  byId: ReadonlyMap<string, LayoutNode>;
}

/** The two edges of a child in one direction, without its margins. */
interface Edges {
  start: number;
  end: number;
}

/** The edges that the rules of a child give it. `null` when no rule says anything. */
type FixedEdges = { [Edge in keyof Edges]: number | null };

function runPass(
  family: Family,
  axis: Axis,
  limit: Limit,
  measureChild: (child: LayoutNode, limit: Limit) => void,
): { places: Map<LayoutNode, Edges>; size: number } {
  const { node } = family;
  const { padding } = node.settings;
  const space = limit.mode === "unlimited" ? null : limit.size;
  const places = new Map<LayoutNode, Edges>();
  const content = { start: Infinity, end: -Infinity };
  let areSomeCentered = false;

  for (const child of sortChildren(family, axis)) {
    const { margin } = child.settings;
    const fixed = readFixedEdges(family, axis, child, places, space);
    measureChild(child, limitBetween(fixed, node, child, axis, space));

    const size = child[axis.size];
    const isCentered = fixed.start === null && fixed.end === null && isOn(child, axis.center);
    areSomeCentered ||= isCentered;
    let start = fixed.start ?? padding[axis.start] + margin[axis.start];
    if (fixed.start === null && fixed.end !== null) start = fixed.end - size;
    if (isCentered && limit.mode === "exactly") start = (limit.size - size) / 2;
    const edges = { start, end: fixed.end ?? start + size };

    places.set(child, edges);
    content.start = Math.min(content.start, edges.start - margin[axis.start]);
    content.end = Math.max(content.end, edges.end + margin[axis.end]);
  }

  const wanted = Math.max(0, content.end) + padding[axis.end];
  const size = fitSize(Math.max(wanted, node.settings[axis.minSize]), limit);
  // Only now the middle and the end of a parent that is as large as its content are known.
  if (areSomeCentered && limit.mode !== "exactly") moveToKnownSize(node, axis, places, size);
  const shift = gravityShift(node, axis, content, size);
  for (const [child, { start }] of places) child[axis.position] = start + shift;
  return { places, size };
}

/** The room that a child may use in the first pass, when nothing is known about the heights. */
function guessHeight(node: LayoutNode, child: LayoutNode, height: Limit): Limit {
  const wanted = child.settings.height;
  if (height.mode === "unlimited") return wanted >= 0 ? exactly(wanted) : UNLIMITED;
  const room = height.size - verticalPadding(node) - verticalMargin(child);
  return wanted === MATCH_PARENT ? exactly(room) : atMost(room);
}

function limitBetween(
  { start, end }: FixedEdges,
  { settings: { padding } }: LayoutNode,
  { settings }: LayoutNode,
  axis: Axis,
  space: number | null,
): Limit {
  const wanted = settings[axis.size];
  if (start !== null && end !== null) return exactly(end - start);
  if (space === null) return wanted >= 0 ? exactly(wanted) : UNLIMITED;

  const first = start ?? padding[axis.start] + settings.margin[axis.start];
  const last = end ?? space - padding[axis.end] - settings.margin[axis.end];
  const room = last - first;
  if (wanted >= 0) return exactly(room >= 0 ? Math.min(room, wanted) : wanted);
  if (wanted === MATCH_PARENT) return exactly(room);
  return room >= 0 ? atMost(room) : UNLIMITED;
}

function readFixedEdges(
  family: Family,
  axis: Axis,
  child: LayoutNode,
  places: ReadonlyMap<LayoutNode, Edges>,
  space: number | null,
): FixedEdges {
  const { padding } = family.node.settings;
  const { margin } = child.settings;
  const [marginStart, marginEnd] = [margin[axis.start], margin[axis.end]];
  const anchorFor = (names: string[]) => {
    const anchor = findAnchor(family, child, names);
    const place = anchor && places.get(anchor);
    return place ? { ...place, node: anchor, margin: anchor.settings.margin } : null;
  };

  if (axis === DOWN) {
    const anchor = anchorFor(BASELINE);
    const baseline = anchor && baselineOf(anchor.node);
    if (baseline !== null) {
      return { start: anchor!.start + baseline - (baselineOf(child) ?? 0), end: null };
    }
  }

  const edges: FixedEdges = { start: null, end: null };
  const before = anchorFor(axis.before);
  if (before) edges.end = before.start - before.margin[axis.start] - marginEnd;
  const after = anchorFor(axis.after);
  if (after) edges.start = after.end + after.margin[axis.end] + marginStart;
  const sameStart = anchorFor(axis.alignStart);
  if (sameStart) edges.start = sameStart.start + marginStart;
  const sameEnd = anchorFor(axis.alignEnd);
  if (sameEnd) edges.end = sameEnd.end - marginEnd;
  if (isOn(child, axis.parentStart)) edges.start = padding[axis.start] + marginStart;
  if (isOn(child, axis.parentEnd) && space !== null) {
    edges.end = space - padding[axis.end] - marginEnd;
  }
  return edges;
}

function moveToKnownSize(
  { settings: { padding } }: LayoutNode,
  axis: Axis,
  places: Map<LayoutNode, Edges>,
  size: number,
): void {
  for (const child of places.keys()) {
    const ownSize = child[axis.size];
    let start: number;
    if (isOn(child, axis.center)) start = (size - ownSize) / 2;
    else if (isOn(child, axis.parentEnd)) start = size - padding[axis.end] - ownSize;
    else continue;
    places.set(child, { start, end: start + ownSize });
  }
}

/** The gravity of the layout moves all children together. */
function gravityShift(
  { settings: { padding, gravity } }: LayoutNode,
  axis: Axis,
  content: Edges,
  size: number,
): number {
  const alignment = axis.alignment(gravity);
  if (content.end < content.start || (alignment !== "center" && alignment !== "end")) return 0;
  const room = size - padding[axis.start] - padding[axis.end];
  const start = align(alignment, room, content.end - content.start, 0, 0);
  return padding[axis.start] + start - content.start;
}

/** The children in an order in which every view comes after the ones that its rules name. */
function sortChildren(family: Family, axis: Axis): LayoutNode[] {
  const rules = [axis.before, axis.after, axis.alignStart, axis.alignEnd];
  if (axis === DOWN) rules.push(BASELINE);
  const { order, hasCircle } = sortByAnchors(presentChildren(family.node), (child) =>
    rules.flatMap((names) => findAnchor(family, child, names) ?? []),
  );
  // Android stops the app in this case. Here, the rule that closes the circle is left out.
  if (hasCircle) family.node.run.notes.add(CIRCLE_NOTE);
  return order;
}

const CIRCLE_NOTE =
  "The rules of some views in a RelativeLayout form a circle. The app would stop there, so the preview leaves out one of these rules.";

/** How many hidden views a rule can jump over. */
const MAX_JUMPS = 50;

/** The view that a rule names. A view that is gone hands over to the one that its own rule names. */
function findAnchor({ byId }: Family, child: LayoutNode, names: string[]): LayoutNode | null {
  let anchor: LayoutNode | undefined = child;
  for (let jumps = 0; jumps < MAX_JUMPS; jumps++) {
    const name = readRule(anchor, names);
    anchor = name === undefined ? undefined : byId.get(idOf(name));
    if (!anchor) return null;
    if (!isGone(anchor)) return anchor === child ? null : anchor;
  }
  return null;
}

function readRule({ settings }: LayoutNode, names: string[]): string | undefined {
  for (const name of names) {
    const value = settings.attributes.get(`android:layout_${name}`);
    if (value !== undefined) return value;
  }
  return undefined;
}

function isOn({ settings }: LayoutNode, names: string[]): boolean {
  return names.some((name) => settings.attributes.get(`android:layout_${name}`) === "true");
}
