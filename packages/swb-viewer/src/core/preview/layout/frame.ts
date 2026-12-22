/** FrameLayout and its relatives: every child has the whole space, and they lie on each other. */
import type { Limit, Size } from "../widget";
import { align, horizontalAlignment, verticalAlignment } from "./gravity";
import { childLimit, exactly, fitSize, UNLIMITED } from "./limits";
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

/** Every child has the whole space, and the views lie on each other. */
export const frameLayout: Container = {
  measure(node, width, height) {
    const size = measureChildren(node, width, height);
    // One child alone cannot differ from the view, so Android leaves it as it is.
    const isKnown = width.mode === "exactly" && height.mode === "exactly";
    if (!isKnown && node.children.length > 1) stretchChildren(node, size, width, height);
    return size;
  },
  place: placeByGravity,
};

/**
 * The child is as high as its content, also when it has a fixed height. `fillViewport` makes a small
 * one as high as the view.
 */
export const scrollView: Container = {
  measure(node, width, height) {
    const size = measureChildren(node, width, height, "height");
    const child = presentChildren(node)[0];
    if (child && fillsViewport(node) && height.mode !== "unlimited") {
      const room = fitSize(size.height, height) - verticalPadding(node) - verticalMargin(child);
      if (child.height < room) measure(child, exactly(child.width), exactly(room));
    }
    return size;
  },
  place: placeByGravity,
};

/** The same to the side: the child is as wide as its content. */
export const horizontalScrollView: Container = {
  measure(node, width, height) {
    const size = measureChildren(node, width, height, "width");
    const child = presentChildren(node)[0];
    if (child && fillsViewport(node) && width.mode !== "unlimited") {
      const room = fitSize(size.width, width) - horizontalPadding(node) - horizontalMargin(child);
      if (child.width < room) measure(child, exactly(room), exactly(child.height));
    }
    return size;
  },
  place: placeByGravity,
};

/** A view that takes all the room it can get, and makes its only child just as large. */
export const fillingLayout: Container = {
  measure(node, width, height) {
    const size = {
      width: width.mode === "unlimited" ? 0 : width.size,
      height: height.mode === "unlimited" ? 0 : height.size,
    };
    // Other children stay without a size, as in the app.
    const child = node.children[0];
    if (child) {
      const roomX = exactly(size.width - horizontalPadding(node));
      measure(child, roomX, exactly(size.height - verticalPadding(node)));
    }
    return size;
  },
  place({ children, settings }) {
    const child = children[0];
    if (!child) return;
    child.x = settings.padding.left;
    child.y = settings.padding.top;
  },
};

/** The direction in which a child gets no limit, whatever size it asks for. */
type FreeDirection = keyof Size;

function fillsViewport({ settings }: LayoutNode): boolean {
  return settings.attributes.get("android:fillViewport") === "true";
}

/** Returns the room that the largest child needs, with its margins and the padding. */
function measureChildren(
  node: LayoutNode,
  width: Limit,
  height: Limit,
  free?: FreeDirection,
): Size {
  const size = { width: 0, height: 0 };
  for (const child of presentChildren(node)) {
    measureChild(node, child, width, height, free);
    size.width = Math.max(size.width, child.width + horizontalMargin(child));
    size.height = Math.max(size.height, child.height + verticalMargin(child));
  }
  size.width += horizontalPadding(node);
  size.height += verticalPadding(node);
  return size;
}

function measureChild(
  node: LayoutNode,
  child: LayoutNode,
  width: Limit,
  height: Limit,
  free?: FreeDirection,
): void {
  const usedWidth = horizontalPadding(node) + horizontalMargin(child);
  const usedHeight = verticalPadding(node) + verticalMargin(child);
  measure(
    child,
    free === "width" ? UNLIMITED : childLimit(width, usedWidth, child.settings.width),
    free === "height" ? UNLIMITED : childLimit(height, usedHeight, child.settings.height),
  );
}

/** Children that fill the view get its real size, now that it is known. */
function stretchChildren(node: LayoutNode, size: Size, width: Limit, height: Limit): void {
  const { minWidth, minHeight } = node.settings;
  const finalWidth = exactly(fitSize(Math.max(size.width, minWidth), width));
  const finalHeight = exactly(fitSize(Math.max(size.height, minHeight), height));
  for (const child of presentChildren(node)) {
    const fillsWidth = child.settings.width === MATCH_PARENT;
    const fillsHeight = child.settings.height === MATCH_PARENT;
    if (!fillsWidth && !fillsHeight) continue;
    measureChild(node, child, fillsWidth ? finalWidth : width, fillsHeight ? finalHeight : height);
  }
}

/** Gives every child its place by its gravity. A child without one stands at the top left. */
export function placeByGravity(node: LayoutNode): void {
  const { padding } = node.settings;
  const roomX = node.width - horizontalPadding(node);
  const roomY = node.height - verticalPadding(node);
  for (const child of presentChildren(node)) {
    const { margin, layoutGravity } = child.settings;
    const [across, down] = [horizontalAlignment(layoutGravity), verticalAlignment(layoutGravity)];
    child.x = padding.left + align(across, roomX, child.width, margin.left, margin.right);
    child.y = padding.top + align(down, roomY, child.height, margin.top, margin.bottom);
  }
}
