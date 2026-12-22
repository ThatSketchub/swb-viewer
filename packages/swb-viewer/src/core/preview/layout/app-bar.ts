/** AppBarLayout: a column that brings its color and its shadow from the theme of the app. */
import type { ProjectResources } from "../resources/resources";
import { drawBackground } from "../widgets/background";
import type { LayoutNode } from "./node";

const ELEVATION = 4;

/** Gives a bar the color and the shadow of the theme where the author chose none. */
export function styleAppBar(
  node: LayoutNode,
  hasBackground: boolean,
  { theme, dimension, drawable }: ProjectResources,
): void {
  const { settings } = node;
  const standard = theme.isMaterial3 ? 0 : ELEVATION;
  settings.elevation ||= dimension(settings.attributes.get("app:elevation")) ?? standard;
  if (hasBackground) return;
  const background = drawable(theme.isMaterial3 ? "?attr/colorSurface" : "?attr/colorPrimary");
  node.draw = ({ width, height }) => drawBackground(background, width, height, settings.elevation);
}
