/** Toolbars: the one of a screen, and the ones that authors put into their layouts. */
import type { ProjectResources } from "../resources/resources";
import { actionBarHeight } from "../resources/resources";
import type { AppTheme } from "../resources/theme";
import type { CssColor, PreviewContext, Shape } from "../types";
import type { Size, WidgetInput } from "../widget";
import { CENTER_LEFT } from "../widgets/box";
import { drawLabel, labelWidth, type LabelStyle } from "../widgets/label";
import type { LayoutNode } from "./node";

/** What a toolbar shows besides its background. */
export interface ToolbarContent {
  title: string;
  /** Where the title starts, in dp from the left edge. */
  titleX: number;
  titleStyle: LabelStyle;
  /** The button in front of the title. */
  button: "back" | "menu" | null;
  buttonColor: CssColor;
}

/** The space at both sides of the content of a toolbar. */
export const TOOLBAR_SIDE = 16;
const BUTTON_WIDTH = 56;
const ICON_SIZE = 24;

/** Lines in a square of 24 by 24. */
const ICONS = {
  back: "M20 12H5M11.5 5.5L5 12L11.5 18.5",
  menu: "M3.5 6.5H20.5M3.5 12H20.5M3.5 17.5H20.5",
};

const CENTER_VERTICAL = 0x10;

/** A toolbar is a row of views after a title. */
export function styleToolbar(
  node: LayoutNode,
  { attributes, context }: Pick<WidgetInput, "attributes" | "context">,
  { theme, color }: ProjectResources,
): void {
  const { settings } = node;
  const title = context.text(attributes.get("app:title") ?? "");
  const titleColor =
    color(attributes.get("app:titleTextColor") ?? "") ??
    color("?android:attr/textColorPrimary") ??
    "#000000de";
  const titleStyle = { ...toolbarTitleSize(theme), color: titleColor };
  const titleWidth = title ? labelWidth(context, title, titleStyle) : 0;
  settings.orientation = "horizontal";
  settings.gravity ||= CENTER_VERTICAL;
  settings.minHeight = Math.max(settings.minHeight, actionBarHeight(theme));
  settings.padding = {
    ...settings.padding,
    left: settings.padding.left + TOOLBAR_SIDE + titleWidth,
  };

  const { draw } = node;
  const content: ToolbarContent = {
    title,
    titleX: TOOLBAR_SIDE,
    titleStyle,
    button: null,
    buttonColor: titleColor,
  };
  node.draw = (bar) => [...draw(bar), ...drawToolbar(bar, content, context)];
}

/** The letters of a title, without their color. */
export function toolbarTitleSize({ isMaterial3 }: AppTheme): Omit<LabelStyle, "color"> {
  return isMaterial3 ? { size: 22 } : { size: 20, weight: 500 };
}

/** Draws the button and the title. A title that is too long ends with `…`. */
export function drawToolbar(
  { width, height }: Size,
  { title, titleX, titleStyle, button, buttonColor }: ToolbarContent,
  context: PreviewContext,
): Shape[] {
  const shapes: Shape[] = [];
  if (button) {
    shapes.push({
      kind: "path",
      d: ICONS[button],
      x: (BUTTON_WIDTH - ICON_SIZE) / 2,
      y: (height - ICON_SIZE) / 2,
      stroke: buttonColor,
      strokeWidth: 2,
    });
  }

  const area = { x: titleX, y: 0, width: Math.max(0, width - titleX - TOOLBAR_SIDE), height };
  const text = title.replace(/\s+/g, " ");
  shapes.push(...drawLabel(context, text, area, { ...titleStyle, placement: CENTER_LEFT }));
  return shapes;
}
