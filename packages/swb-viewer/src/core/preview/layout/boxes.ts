/** Turns placed nodes into the boxes of the picture. */
import type { ViewNode } from "../../types";
import { formatCount } from "../resources/numbers";
import type { PreviewBox, Shape } from "../types";
import { isGone, type LayoutNode, type Window } from "./node";

/** More than this would make a browser slow. */
const MAX_BOXES = 6_000;
const MAX_SHAPES = 20_000;
/** Sums of numbers with a fraction are never quite exact. */
const TOLERANCE = 0.01;

/** What all boxes of one picture share. */
interface Budget {
  boxesLeft: number;
  shapesLeft: number;
  designOf(view: ViewNode): ViewNode | null;
}

/** `designOf` finds the view of the project that a view of the picture stands for. */
export function toBox(
  root: LayoutNode,
  designOf: (view: ViewNode) => ViewNode | null = (view) => view,
): PreviewBox {
  return createBox(root, true, { boxesLeft: MAX_BOXES, shapesLeft: MAX_SHAPES, designOf });
}

/** `clip` tells whether the view around this one cuts off what lies outside this one. */
function createBox(node: LayoutNode, clip: boolean, budget: Budget): PreviewBox {
  budget.boxesLeft--;
  const shapes = drawNode(node, budget);
  const box: PreviewBox = {
    key: node.key,
    view: node.view && budget.designOf(node.view),
    label: node.label,
    x: round(node.x),
    y: round(node.y),
    width: round(node.width),
    height: round(node.height),
    shapes,
    children: createChildren(node, budget),
    clip,
    scroll: node.scroll,
    ...readLook(node),
  };
  // A shadow lies outside the view, so a view with a shadow cannot be cut off as a whole.
  const hasShadow = clip && shapes.some((shape) => elevationOf(shape) > 0);
  if (hasShadow) box.clip = false;
  const window = readWindow(node, hasShadow);
  return window ? withWindow(box, window) : box;
}

function drawNode(node: LayoutNode, budget: Budget): Shape[] {
  const shapes = budget.shapesLeft > 0 ? node.draw(node) : [];
  if (shapes.length >= budget.shapesLeft) {
    node.run.notes.add(
      `The picture has more than ${formatCount(MAX_SHAPES)} texts and areas. The last ones are left out.`,
    );
  }
  const shown = shapes.slice(0, budget.shapesLeft).map(roundShape);
  budget.shapesLeft -= shown.length;
  return shown;
}

/** Puts the children into a box of their own, which cuts them off while the view itself stays whole. */
function withWindow(box: PreviewBox, { x, y, width, height, radius }: Window): PreviewBox {
  if (box.children.length === 0) return box;
  const content: PreviewBox = {
    key: `${box.key}:content`,
    view: null,
    label: "Content",
    x: round(x),
    y: round(y),
    width: round(width),
    height: round(height),
    shapes: [],
    children: box.children.map((child) => ({
      ...child,
      x: round(child.x - x),
      y: round(child.y - y),
    })),
    clip: true,
    scroll: box.scroll,
    ...(radius > 0 && { clipRadius: round(radius) }),
  };
  return { ...box, scroll: "none", children: [content] };
}

function createChildren(node: LayoutNode, budget: Budget): PreviewBox[] {
  const { children, settings, run } = node;
  const clip = settings.attributes.get("android:clipChildren") !== "false";
  const boxes: { box: PreviewBox; elevation: number }[] = [];
  const lines = node.drawLines?.(node).map(roundShape) ?? [];
  if (lines.length > 0) boxes.push({ box: linesBox(node, lines), elevation: 0 });

  for (const child of children) {
    if (isGone(child)) continue;
    if (budget.boxesLeft <= 0) {
      run.notes.add(
        `The picture has more than ${formatCount(MAX_BOXES)} parts. The last ones are left out.`,
      );
      break;
    }
    const box = createBox(child, clip, budget);
    const elevation = Math.max(child.settings.elevation, ...box.shapes.map(elevationOf));
    boxes.push({ box, elevation });
  }
  // Views with a higher elevation cover the others, whatever their order in the layout.
  return boxes.sort((a, b) => a.elevation - b.elevation).map(({ box }) => box);
}

/** The lines are a child as well, because they move together with the rows between them. */
function linesBox({ key, width, height }: LayoutNode, shapes: Shape[]): PreviewBox {
  return {
    key: `${key}:lines`,
    view: null,
    label: "Lines",
    x: 0,
    y: 0,
    width: round(width),
    height: round(height),
    shapes,
    children: [],
    clip: false,
    scroll: "none",
  };
}

function elevationOf(shape: Shape): number {
  return shape.kind === "rect" ? (shape.elevation ?? 0) : 0;
}

/** The part of a view in which its children show, or `null` when the box itself is enough. */
function readWindow(node: LayoutNode, hasShadow: boolean): Window | null {
  if (node.window) return node.window(node);
  const { attributes, padding } = node.settings;
  if (attributes.get("android:clipChildren") === "false") return null;

  const whole = { x: 0, y: 0, width: node.width, height: node.height, radius: 0 };
  const inside = {
    x: padding.left,
    y: padding.top,
    width: Math.max(0, node.width - padding.left - padding.right),
    height: Math.max(0, node.height - padding.top - padding.bottom),
    radius: 0,
  };
  const hasPadding = Object.values(padding).some((side) => side > 0);
  // Android cuts the children off at the padding. That only matters when one reaches into it.
  if (hasPadding && attributes.get("android:clipToPadding") !== "false") {
    return isAnyOutside(node, inside) ? inside : null;
  }
  return hasShadow && isAnyOutside(node, whole) ? whole : null;
}

function isAnyOutside({ children }: LayoutNode, { x, y, width, height }: Window): boolean {
  return children.some((child) => {
    if (isGone(child)) return false;
    const { rotation, scaleX, scaleY, translationX, translationY } = child.settings.look;
    if (rotation !== 0 || scaleX > 1 || scaleY > 1) return true;
    const [left, top] = [child.x + translationX, child.y + translationY];
    return (
      left < x - TOLERANCE ||
      top < y - TOLERANCE ||
      left + child.width > x + width + TOLERANCE ||
      top + child.height > y + height + TOLERANCE
    );
  });
}

function readLook({ settings: { look, visibility } }: LayoutNode): Partial<PreviewBox> {
  const { opacity, rotation, scaleX, scaleY, translationX, translationY } = look;
  return {
    ...(opacity !== 1 && { opacity: round(opacity) }),
    ...(rotation !== 0 && { rotation: round(rotation) }),
    ...(scaleX !== 1 && { scaleX: round(scaleX) }),
    ...(scaleY !== 1 && { scaleY: round(scaleY) }),
    ...(translationX !== 0 && { translationX: round(translationX) }),
    ...(translationY !== 0 && { translationY: round(translationY) }),
    ...(visibility === "invisible" && { isHidden: true }),
  };
}

/** Two digits are finer than a pixel on any screen, and keep the picture small. */
function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function roundShape(shape: Shape): Shape {
  const place = { x: round(shape.x), y: round(shape.y) };
  if (shape.kind === "rect" || shape.kind === "image") {
    return { ...shape, ...place, width: round(shape.width), height: round(shape.height) };
  }
  return { ...shape, ...place };
}
