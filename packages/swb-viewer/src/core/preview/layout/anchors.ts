/** Puts views in an order in which every one comes after the views that it refers to. */
import type { LayoutNode } from "./node";

/** Views that refer to each other in a circle still get a place, and `hasCircle` is true. */
export function sortByAnchors(
  children: readonly LayoutNode[],
  anchorsOf: (child: LayoutNode) => LayoutNode[],
): { order: LayoutNode[]; hasCircle: boolean } {
  const order: LayoutNode[] = [];
  const states = new Map<LayoutNode, "open" | "done">();
  let hasCircle = false;
  for (const first of children) {
    const path = [first];
    while (path.length > 0) {
      const child = path[path.length - 1]!;
      const state = states.get(child);
      if (state) {
        path.pop();
        if (state === "open") order.push(child);
        states.set(child, "done");
        continue;
      }
      states.set(child, "open");
      for (const anchor of anchorsOf(child)) {
        const anchorState = states.get(anchor);
        if (!anchorState) path.push(anchor);
        hasCircle ||= anchorState === "open";
      }
    }
  }
  return { order, hasCircle };
}

/** The views by their id. One without an id cannot be named by another one. */
export function viewsById(children: readonly LayoutNode[]): Map<string, LayoutNode> {
  return new Map(children.filter(({ id }) => id !== "").map((child) => [child.id, child]));
}

/** The id in `@id/name`, or the name itself. */
export function idOf(value: string): string {
  return value.replace(/^@\+?(?:\w+:)?id\//, "");
}
