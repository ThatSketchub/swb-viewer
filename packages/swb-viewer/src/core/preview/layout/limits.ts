/** The space that a view may use, and how it passes from a parent to its children. */
import type { Limit } from "../widget";
import { MATCH_PARENT } from "./settings";

/** Keeps sums of many large views in the range that a browser can draw. */
const MAX_SIZE = 1_000_000;

/** The view can be as large as it wants. */
export const UNLIMITED: Limit = { mode: "unlimited" };

/** The view has to be this large. */
export function exactly(size: number): Limit {
  return { mode: "exactly", size: cleanSize(size) };
}

/** The view can be smaller than this, but not larger. */
export function atMost(size: number): Limit {
  return { mode: "atMost", size: cleanSize(size) };
}

/** Turns any number into a size that a view can have. */
export function cleanSize(size: number): number {
  return Math.min(MAX_SIZE, Math.max(0, size || 0));
}

/** The limit for a child that asks for `wanted` in a parent where `used` is already taken. */
export function childLimit(parent: Limit, used: number, wanted: number): Limit {
  if (wanted >= 0) return exactly(wanted);
  if (parent.mode === "unlimited") return UNLIMITED;
  const isFixed = parent.mode === "exactly" && wanted === MATCH_PARENT;
  return isFixed ? exactly(parent.size - used) : atMost(parent.size - used);
}

/** The size that a view gets when it wants `size`. */
export function fitSize(size: number, limit: Limit): number {
  if (limit.mode === "exactly") return limit.size;
  return limit.mode === "atMost" ? Math.min(size, limit.size) : size;
}

/** Whether two limits ask for the same. */
export function isSameLimit(first: Limit, second: Limit): boolean {
  if (first.mode === "unlimited" || second.mode === "unlimited") return first.mode === second.mode;
  return first.mode === second.mode && first.size === second.size;
}
