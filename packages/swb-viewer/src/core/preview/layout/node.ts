/** A view on its way to a place on the screen, and the pass that measures it. */
import type { ViewNode } from "../../types";
import type { Shape } from "../types";
import type { Limit, Size } from "../widget";
import { cleanSize, fitSize, isSameLimit } from "./limits";
import type { ViewSettings } from "./settings";

/** One view while its size and its place are worked out. */
export interface LayoutNode {
  key: string;
  /** The class name, without its package. */
  label: string;
  /** The id that the rules of other views refer to. */
  id: string;
  view: ViewNode | null;
  settings: ViewSettings;
  /** How the view measures itself and places its children. */
  container: Container;
  children: LayoutNode[];
  /** Draws the view itself, below its children. The view and its children have their places. */
  draw(node: LayoutNode): Shape[];
  /** Draws the lines between the children, which move together with them. */
  drawLines?(node: LayoutNode): Shape[];
  /** Whether the children can be moved because there is more of them than fits. */
  scroll: "none" | "vertical" | "horizontal";
  /** The part of the view in which children can be seen, when it is not the whole view. */
  window?(node: LayoutNode): Window;

  /** The place inside the parent, and the size. The two passes fill these in. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** What the view measured so far, for one pair of limits each. */
  measurements: Measurement[];
  /** The measurement that the size comes from. */
  measurement: Measurement | null;
  /** The measurement that the views inside were worked out for. */
  contentOf: Measurement | null;
  run: LayoutRun;
}

interface Measurement extends Size {
  limits: { width: Limit; height: Limit };
  /** Only there when somebody asked for it. */
  baseline?: number | null;
}

/** The part of a view behind which its content moves. */
export interface Window extends Size {
  x: number;
  y: number;
  radius: number;
}

/** How a kind of view measures and places the views inside it. */
export interface Container {
  /** Measures the children, and returns the size that the view wants, with its padding. */
  measure(node: LayoutNode, width: Limit, height: Limit): Size;
  /** Sets the place of every child. The size of the view itself is final by then. */
  place(node: LayoutNode): void;
  /** The distance from the top to the first line of text. The view has its size by then. */
  baseline?(node: LayoutNode): number | null;
}

/** What all views of one picture share. */
export interface LayoutRun {
  /** Some containers measure their children twice, so a deep layout could take for ever. */
  measurementsLeft: number;
  /** What is not the same as in the app, in plain English. */
  notes: Set<string>;
}

/** A node that nobody measured yet. */
export function createNode(
  parts: Pick<LayoutNode, "key" | "label" | "id" | "settings" | "container" | "run"> &
    Partial<LayoutNode>,
): LayoutNode {
  return {
    view: null,
    children: [],
    draw: () => [],
    scroll: "none",
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    measurements: [],
    measurement: null,
    contentOf: null,
    ...parts,
  };
}

/** Hardly any parent tries more limits than this for one child. */
const MAX_REMEMBERED = 8;

/**
 * Sets the size of a node. Many parents measure a child several times with different limits. Its
 * answers are remembered, because the work would double with every level of nesting otherwise.
 */
export function measure(node: LayoutNode, width: Limit, height: Limit): void {
  const known = node.measurements.find(
    ({ limits }) => isSameLimit(limits.width, width) && isSameLimit(limits.height, height),
  );
  const measurement = known ?? measureContent(node, width, height);
  node.measurement = measurement;
  node.width = measurement.width;
  node.height = measurement.height;
}

function measureContent(node: LayoutNode, width: Limit, height: Limit): Measurement {
  const { run, measurements } = node;
  let wanted: Size = node;
  if (run.measurementsLeft > 0) {
    run.measurementsLeft--;
    wanted = node.container.measure(node, width, height);
  } else {
    run.notes.add("The layout is too complicated to work out completely. Some sizes are wrong.");
  }
  const { minWidth, minHeight } = node.settings;
  const measurement: Measurement = {
    limits: { width, height },
    width: cleanSize(fitSize(Math.max(wanted.width, minWidth), width)),
    height: cleanSize(fitSize(Math.max(wanted.height, minHeight), height)),
  };
  if (measurements.push(measurement) > MAX_REMEMBERED) measurements.shift();
  node.contentOf = measurement;
  return measurement;
}

/** A remembered size says nothing about the views inside, so they are worked out once more. */
function updateContent(node: LayoutNode): void {
  const { measurement } = node;
  if (!measurement || measurement === node.contentOf) return;
  node.container.measure(node, measurement.limits.width, measurement.limits.height);
  node.contentOf = measurement;
}

/** Places everything inside a node that has its final size. */
export function placeChildren(node: LayoutNode): void {
  updateContent(node);
  node.container.place(node);
  for (const child of node.children) if (!isGone(child)) placeChildren(child);
}

/** Whether a view takes up no room at all. */
export function isGone(node: LayoutNode): boolean {
  return node.settings.visibility === "gone";
}

/** The children that take up room. */
export function presentChildren(node: LayoutNode): LayoutNode[] {
  return node.children.filter((child) => !isGone(child));
}

/** How far the line of the text is below the top of a view, or `null` without a text. */
export function baselineOf(node: LayoutNode): number | null {
  const { container, measurement } = node;
  if (!measurement || !container.baseline) return null;
  if (measurement.baseline === undefined) {
    updateContent(node);
    const baseline = container.baseline(node);
    measurement.baseline = baseline !== null && Number.isFinite(baseline) ? baseline : null;
  }
  return measurement.baseline;
}

/** The space at the left and at the right of a view. */
export function horizontalMargin({ settings }: LayoutNode): number {
  return settings.margin.left + settings.margin.right;
}

/** The space above and below a view. */
export function verticalMargin({ settings }: LayoutNode): number {
  return settings.margin.top + settings.margin.bottom;
}

/** The space at the left and at the right inside a view. */
export function horizontalPadding({ settings }: LayoutNode): number {
  return settings.padding.left + settings.padding.right;
}

/** The space at the top and at the bottom inside a view. */
export function verticalPadding({ settings }: LayoutNode): number {
  return settings.padding.top + settings.padding.bottom;
}
