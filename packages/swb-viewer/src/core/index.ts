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
export { cssColor } from "./color";
