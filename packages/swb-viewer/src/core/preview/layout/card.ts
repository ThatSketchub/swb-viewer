/** CardView: a FrameLayout with round corners, a shadow and a padding of its own. */
import { cssColor } from "../../color";
import { ViewType } from "../../tables/view-types";
import type { ExtraAttributes } from "../resources/attributes";
import type { ProjectResources } from "../resources/resources";
import type { CssColor } from "../types";
import { savedBackgroundColor } from "../widgets/background";
import type { WidgetInput } from "../widget";
import type { LayoutNode } from "./node";
import { CARD_PADDING, readPadding } from "./settings";

interface CardLook {
  fill: CssColor;
  radius: number;
  elevation: number;
  stroke: CssColor | null;
  strokeWidth: number;
}

/** Gives a card its background, its round corners, its border and its shadow. */
export function styleCard(
  node: LayoutNode,
  input: WidgetInput,
  extra: ExtraAttributes,
  resources: ProjectResources,
): void {
  const { settings } = node;
  const look = readLook(node.label, input, resources);
  const { x, y } = readShadowRoom(input, look);
  // Any other layout that the author turned into a card writes `android:padding`, which a card ignores.
  const own = input.view.type === ViewType.CardView ? input.view.layout : {};
  const padding = readPadding(CARD_PADDING, own, extra, resources);
  settings.padding = {
    left: padding.left + x,
    top: padding.top + y,
    right: padding.right + x,
    bottom: padding.bottom + y,
  };

  const cardArea = ({ width, height }: LayoutNode) => ({
    x,
    y,
    width: Math.max(0, width - x * 2),
    height: Math.max(0, height - y * 2),
    radius: look.radius,
  });
  node.window = cardArea;
  node.draw = (card) => {
    const area = cardArea(card);
    const { fill, elevation, stroke, strokeWidth } = look;
    // A corner cannot be rounder than a half circle.
    const radius = Math.min(area.radius, area.width / 2, area.height / 2);
    if (!stroke) return [{ kind: "rect", ...area, radius, fill, elevation }];
    const line = strokeWidth / 2;
    return [
      { kind: "rect", ...area, radius, fill, elevation },
      {
        kind: "rect",
        x: area.x + line,
        y: area.y + line,
        width: Math.max(0, area.width - strokeWidth),
        height: Math.max(0, area.height - strokeWidth),
        radius: Math.max(0, radius - line),
        stroke,
        strokeWidth,
      },
    ];
  };
}

function readLook(className: string, input: WidgetInput, resources: ProjectResources): CardLook {
  const { attributes } = input;
  const size = (name: string, fallback: number) =>
    Math.max(0, resources.dimension(attributes.get(`app:${name}`)) ?? fallback);
  const color = (name: string) => resources.color(attributes.get(`app:${name}`) ?? "");
  const standard = standardLook(className, attributes.get("style") ?? "", resources);
  return {
    fill: color("cardBackgroundColor") ?? savedBackgroundColor(input) ?? standard.fill,
    radius: size("cardCornerRadius", standard.radius),
    elevation: size("cardElevation", standard.elevation),
    stroke: color("strokeColor") ?? standard.stroke,
    strokeWidth: size("strokeWidth", standard.strokeWidth),
  };
}

function standardLook(className: string, style: string, resources: ProjectResources): CardLook {
  const { theme } = resources;
  const themeColor = (name: string) => resources.color(`?attr/${name}`) ?? cssColor(-1);
  const plain = { stroke: null, strokeWidth: 0 };
  if (className !== "MaterialCardView") {
    return { ...plain, fill: theme.isDark ? "#424242" : "#ffffff", radius: 2, elevation: 2 };
  }
  if (!theme.isMaterial3) {
    return { ...plain, fill: themeColor("colorSurface"), radius: 4, elevation: 1 };
  }
  if (style.includes("Elevated")) {
    return { ...plain, fill: themeColor("colorSurfaceContainerLow"), radius: 12, elevation: 1 };
  }
  if (style.includes("Filled")) {
    return { ...plain, fill: themeColor("colorSurfaceContainerHighest"), radius: 12, elevation: 0 };
  }
  return {
    fill: themeColor("colorSurface"),
    radius: 12,
    elevation: 0,
    stroke: themeColor("colorOutlineVariant"),
    strokeWidth: 1,
  };
}

/** With `cardUseCompatPadding`, the card gets smaller so that its shadow fits inside the view. */
function readShadowRoom({ attributes }: WidgetInput, { elevation, radius }: CardLook) {
  if (attributes.get("app:cardUseCompatPadding") !== "true") return { x: 0, y: 0 };
  const isCornerFree = attributes.get("app:cardPreventCornerOverlap") !== "false";
  const corner = isCornerFree ? (1 - Math.SQRT1_2) * radius : 0;
  return { x: elevation + corner, y: elevation * 1.5 + corner };
}
