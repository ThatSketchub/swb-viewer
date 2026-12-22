/** Room on the four sides of something. */
import type { Insets } from "../widget";

/** No room on any side. */
export const NO_PADDING: Insets = { left: 0, top: 0, right: 0, bottom: 0 };

/** Puts two rooms next to each other. */
export function addInsets(first: Insets, second: Insets): Insets {
  return {
    left: first.left + second.left,
    top: first.top + second.top,
    right: first.right + second.right,
    bottom: first.bottom + second.bottom,
  };
}
