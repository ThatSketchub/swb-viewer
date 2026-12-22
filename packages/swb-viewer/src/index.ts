/**
 * The viewer as a React component, a function that puts it on any other page, and everything from
 * `swb-viewer/core`. The page also needs the style sheet `swb-viewer/style.css`.
 */
import "./react/styles/index.css";

export * from "./core";
export { SwbViewer, type SwbViewerProps } from "./react/SwbViewer";
export type { ViewerSource } from "./react/state/load";
export { mountSwbViewer, type MountedSwbViewer } from "./react/mount";
export {
  fitView,
  formatView,
  parseView,
  type ScreenTab,
  type ViewerPage,
  type ViewerView,
} from "./react/state/view";
