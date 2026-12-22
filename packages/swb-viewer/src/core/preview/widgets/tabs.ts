/** A row of tabs, with the tabs from the layout or with a few sample ones. */
import { readInjectedAttributes } from "../resources/attributes";
import { drawDrawable } from "../resources/drawable-shapes";
import { fade } from "../resources/colors";
import { drawableName } from "../resources/references";
import type { CssColor, PreviewImage, Shape } from "../types";
import type { Widget, WidgetInput } from "../widget";
import { attribute, colorAttribute, flagAttribute, sizeAttribute, styleName } from "./attributes";
import {
  chosenBackground,
  drawableAttribute,
  drawBackground,
  drawChosenBackground,
  elevationOf,
} from "./background";
import { areaInside, fill, fit, paddingOf, type Area } from "./box";
import { drawLabel, labelWidth, type LabelStyle } from "./label";
import { rectangle, tintShapes } from "./shapes";
import { textAppearanceOf } from "./text-appearance";
import { themeOf } from "./theme";

interface Tab {
  text: string;
  icon: PreviewImage | null;
}

interface TabsLook {
  background: CssColor | null;
  /** A thin line below all tabs. */
  bottomLine: CssColor | null;
  selected: CssColor;
  other: CssColor;
  /** The icons of the chosen tab and of the others. Without a color, they stay as they are. */
  selectedIcon: CssColor | null;
  otherIcon: CssColor | null;
  indicator: CssColor;
  indicatorHeight: number;
  /** Whether the indicator is as wide as the tab, and not as its text. */
  isIndicatorFull: boolean;
  isCapitals: boolean;
  /** As a part of the text size. */
  letterSpacing: number;
}

const SAMPLE_TABS: readonly Tab[] = ["Tab 1", "Tab 2", "Tab 3"].map((text) => ({
  text,
  icon: null,
}));
const MOST_TABS = 30;

const HEIGHT = 48;
const HEIGHT_WITH_ICONS = 72;
const ICON_SIZE = 24;
const TAB_PADDING = 12;
const SMALLEST_TAB = 72;
const LARGEST_TAB = 264;

/** A row of tabs, of which the first one is chosen. */
export const tabLayout: Widget = {
  measure(input, width, height) {
    const tabs = tabsOf(input);
    const hasBoth = tabs.some(({ text, icon }) => text !== "" && icon !== null);
    const { top, bottom } = paddingOf(input);
    const wanted = (hasBoth ? HEIGHT_WITH_ICONS : HEIGHT) + top + bottom;
    return { width: fill(width, 360), height: fit(wanted, height) };
  },
  draw(input, width, height) {
    const look = tabsLook(input);
    const tabs = tabsOf(input);
    const own = chosenBackground(input);
    const shapes: Shape[] =
      own || !look.background
        ? drawChosenBackground(input, width, height)
        : drawBackground(
            { kind: "color", color: look.background },
            width,
            height,
            elevationOf(input),
          );
    if (look.bottomLine && !own) {
      shapes.push(rectangle({ x: 0, y: height - 1, width, height: 1 }, { fill: look.bottomLine }));
    }
    // As in the app, the tabs are together as wide as the whole view, also when it has a padding.
    const row = { ...areaInside(width, height, paddingOf(input)), width };
    const places = placeTabs(input, tabs, look, row);
    places.forEach((place, index) => {
      const isSelected = index === 0;
      if (isSelected) shapes.push(...drawIndicator(input, tabs[index]!, look, place));
      if (place.x < width) shapes.push(...drawTab(input, tabs[index]!, look, place, isSelected));
    });
    return shapes;
  },
};

/** An author can put the tabs into the layout. Most apps make them with their code. */
function tabsOf({ view, context }: WidgetInput): readonly Tab[] {
  const tabs = view.children.slice(0, MOST_TABS).map((child): Tab => {
    const attributes = readInjectedAttributes(child.inject);
    const icon = drawableName(attributes.get("android:icon") ?? "");
    return {
      text: context.text(attributes.get("android:text") ?? ""),
      icon: icon ? context.image(icon) : null,
    };
  });
  return tabs.length > 0 ? tabs : SAMPLE_TABS;
}

function tabsLook(input: WidgetInput): TabsLook {
  const standard = standardLook(input);
  const text = colorAttribute(input, "app:tabTextColor");
  const appearance = textAppearanceOf(input, "app:tabTextAppearance");
  const icons = colorAttribute(input, "app:tabIconTint");
  return {
    ...standard,
    selectedIcon: icons ?? standard.selectedIcon,
    otherIcon: icons ?? standard.otherIcon,
    selected: colorAttribute(input, "app:tabSelectedTextColor") ?? text ?? standard.selected,
    other: text ?? standard.other,
    indicator: colorAttribute(input, "app:tabIndicatorColor") ?? standard.indicator,
    indicatorHeight: sizeAttribute(input, "app:tabIndicatorHeight") ?? standard.indicatorHeight,
    isIndicatorFull: flagAttribute(input, "app:tabIndicatorFullWidth") ?? standard.isIndicatorFull,
    isCapitals: appearance
      ? (appearance.isCapitals ?? false)
      : (flagAttribute(input, "app:textAllCaps") ?? standard.isCapitals),
  };
}

/** The look that the theme of the app gives to every row of tabs. */
function standardLook(input: WidgetInput): TabsLook {
  const { color, design } = themeOf(input.context);
  const classic: TabsLook = {
    background: null,
    bottomLine: null,
    selected: color("textColorPrimary"),
    other: color("textColorSecondary"),
    selectedIcon: null,
    otherIcon: null,
    indicator: color("colorAccent"),
    indicatorHeight: 2,
    isIndicatorFull: true,
    isCapitals: true,
    letterSpacing: 0,
  };
  if (design === "classic") return classic;
  if (design === "material3") return material3Look(input);
  const [selected, other] = [color("colorPrimary"), fade(color("colorOnSurface"), 0.6)];
  return {
    ...classic,
    background: color("colorSurface"),
    selected,
    other,
    selectedIcon: selected,
    otherIcon: other,
    indicator: color("colorPrimary"),
    letterSpacing: 0.089,
  };
}

function material3Look(input: WidgetInput): TabsLook {
  const { color } = themeOf(input.context);
  const style = styleName(input);
  const isSecondary = style.includes("Secondary");
  const selected = color(isSecondary ? "colorOnSurface" : "colorPrimary");
  const other = color("colorOnSurfaceVariant");
  return {
    background: style.includes("OnSurface") ? null : color("colorSurface"),
    bottomLine: color("colorOutlineVariant"),
    selected,
    other,
    selectedIcon: selected,
    otherIcon: other,
    indicator: color("colorPrimary"),
    indicatorHeight: isSecondary ? 2 : 3,
    isIndicatorFull: isSecondary,
    isCapitals: false,
    letterSpacing: 0.007,
  };
}

/** Tabs share the width of the row. In one that scrolls, every tab is as wide as its content. */
function placeTabs(input: WidgetInput, tabs: readonly Tab[], look: TabsLook, row: Area): Area[] {
  const isScrollable = attribute(input, "app:tabMode") === "scrollable";
  const isCentered = attribute(input, "app:tabGravity") === "center";
  const contentWidth = (tab: Tab) => {
    const content = Math.max(tabTextWidth(input, tab, look), tab.icon ? ICON_SIZE : 0);
    return Math.min(LARGEST_TAB, Math.max(SMALLEST_TAB, content + TAB_PADDING * 2));
  };
  const widths = tabs.map((tab) =>
    isScrollable || isCentered ? contentWidth(tab) : row.width / tabs.length,
  );
  const total = widths.reduce((sum, one) => sum + one, 0);
  let x = row.x + (isCentered && !isScrollable ? Math.max(0, (row.width - total) / 2) : 0);
  return widths.map((tabWidth) => {
    const place = { ...row, x, width: tabWidth };
    x += tabWidth;
    return place;
  });
}

function tabStyle(input: WidgetInput, look: TabsLook, isSelected: boolean): LabelStyle {
  const appearance = textAppearanceOf(input, "app:tabTextAppearance");
  const size = appearance?.size ?? 14;
  return {
    size,
    color: isSelected ? look.selected : look.other,
    // A style from the author without a weight is a regular one.
    weight: appearance ? (appearance.weight ?? 400) : 500,
    letterSpacing: (appearance ? (appearance.letterSpacing ?? 0) : look.letterSpacing) * size,
  };
}

function shownText({ text }: Tab, { isCapitals }: TabsLook): string {
  return isCapitals ? text.toUpperCase() : text;
}

function tabTextWidth(input: WidgetInput, tab: Tab, look: TabsLook): number {
  return labelWidth(input.context, shownText(tab, look), tabStyle(input, look, true));
}

function drawTab(
  input: WidgetInput,
  tab: Tab,
  look: TabsLook,
  place: Area,
  isSelected: boolean,
): Shape[] {
  const text = shownText(tab, look);
  const inner = {
    ...place,
    x: place.x + TAB_PADDING,
    width: Math.max(0, place.width - TAB_PADDING * 2),
  };
  const style = tabStyle(input, look, isSelected);
  if (!tab.icon) return drawLabel(input.context, text, inner, style);

  const contentHeight = text === "" ? ICON_SIZE : ICON_SIZE + 8 + style.size * 1.33;
  const top = place.y + (place.height - contentHeight) / 2;
  const iconColor = isSelected ? look.selectedIcon : look.otherIcon;
  const icon: Shape = {
    kind: "image",
    name: tab.icon.name,
    x: place.x + (place.width - ICON_SIZE) / 2,
    y: top,
    width: ICON_SIZE,
    height: ICON_SIZE,
    ...(iconColor && { tint: iconColor }),
  };
  const textArea = { ...inner, y: top + ICON_SIZE + 8, height: contentHeight - ICON_SIZE - 8 };
  return [icon, ...(text === "" ? [] : drawLabel(input.context, text, textArea, style))];
}

function drawIndicator(input: WidgetInput, tab: Tab, look: TabsLook, place: Area): Shape[] {
  const content = Math.max(24, tabTextWidth(input, tab, look));
  const width = look.isIndicatorFull ? place.width : Math.min(content, place.width);
  const height = Math.min(look.indicatorHeight, place.height);
  const isOnTop = attribute(input, "app:tabIndicatorGravity") === "top";
  const line = {
    x: place.x + (place.width - width) / 2,
    y: isOnTop ? place.y : place.y + place.height - height,
    width,
    height,
  };
  const own = drawableAttribute(input, "app:tabIndicator");
  if (own) return tintShapes(drawDrawable(own, line), look.indicator);
  if (height === 0) return [];
  const isRound = !look.isIndicatorFull && height > 1;
  return [
    rectangle(line, { fill: look.indicator, ...(isRound && { radius: [height, height, 0, 0] }) }),
  ];
}
