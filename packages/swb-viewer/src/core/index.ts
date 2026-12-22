/**
 * Everything that does not draw to a page: opening a project and reading what is inside it.
 *
 * This entry point has no React in it, and it also runs in Node.js.
 */
export type * from "./types";
export { loadSwb, openSwb, type OpenOptions, type SwbSource } from "./open";
export type { OpenLimits } from "./archive/open-archive";
export { SwbError, type SwbErrorCode } from "./errors";
export { resolveLink, type DownloadOptions } from "./archive/load";
export { isContainerType, viewClassName, ViewType } from "./tables/view-types";

// Text
export {
  canSpread,
  createCanvasMeasurer,
  MONOSPACE_FONT_STACK,
  SYSTEM_FONT,
  SYSTEM_FONT_STACK,
  type FontWeight,
  type TextMeasurer,
  type TextStyle,
} from "./text/measure";
export { cssColor } from "./color";
