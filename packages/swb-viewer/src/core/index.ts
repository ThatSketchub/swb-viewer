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

// Code
export {
  activityToJava,
  generateCode,
  layoutToXml,
  manifestToXml,
  projectToMarkdown,
  scriptToJava,
  type CodeLanguage,
  type CodeSpan,
  type GeneratedFile,
  type GeneratedText,
} from "./codegen";

// Blocks
export { createAppearance } from "./blocks/appearance";
export {
  HEADER_ID,
  layoutScript,
  type BlockAppearance,
  type LayoutContext,
  type PlacedBlock,
  type PlacedField,
  type PlacedText,
  type ScriptHeader,
  type ScriptLayout,
} from "./blocks/layout";
export {
  HIGHLIGHT_WIDTH,
  SHADOW_WIDTH,
  shapePaths,
  type BlockShape,
  type ShapePaths,
} from "./blocks/shapes";
export { listScripts, scriptHeader, type ScriptGroup, type ScriptInfo } from "./logic/scripts";
export { menuLabel, type ColorTheme } from "./tables/blocks";

// Screens
export { findImage, previewScreen, resolveColor, vectorDrawableToSvg } from "./preview";
export type { ColorReader } from "./preview/resources/colors";
export type {
  CssColor,
  Gradient,
  PreviewBox,
  PreviewImage,
  PreviewOptions,
  ScreenPreview,
  Shape,
} from "./preview/types";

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
