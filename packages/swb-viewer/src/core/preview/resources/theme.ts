/** The theme of the app: what `?attr/colorPrimary` and the other names in it stand for. */
import { collectAppFacts } from "../../codegen/facts";
import type { SwbProject } from "../../types";
import { parseReference } from "./references";
import { resolveStyle, type ResourceValues } from "./values";
import { childElements, type XmlElement } from "./xml";

/**
 * `classic` is the look of Android 5 and of AppCompat. Most apps have it, also those that use the
 * Material Components library: their theme leaves a plain `<Button>` as it is. The widgets of that
 * library then follow Material 2.
 */
export type Design = "classic" | "material2" | "material3";

/** The theme of an app or of one of its screens. */
export interface AppTheme {
  /** Whether the app uses AppCompat. Without it, the bars and widgets are those of Android. */
  usesAppCompat: boolean;
  design: Design;
  isMaterial3: boolean;
  isDark: boolean;
  /** Whether the bar at the top of a screen has a dark theme of its own, with white letters. */
  hasDarkAppBar: boolean;
  /** By name without `android:`. The values are written like those in a resource file. */
  attributes: ReadonlyMap<string, string>;
}

const STANDARD_THEME = "AppTheme";
/** The generated layouts give this theme to the bar around the toolbar. */
export const APP_BAR_THEME = "AppTheme.AppBarOverlay";
const DARK_OVERLAY = /^ThemeOverlay\.(?:MaterialComponents|Material3)\.Dark\b/;

/** The theme that the manifest names for a screen. Without a class name, that of the whole app. */
export function nameOfTheme(manifest: XmlElement | null, className: string | null): string {
  const application = manifest && childNamed(manifest, "application");
  const screen =
    className &&
    application &&
    childElements(application).find(
      ({ name, attributes }) =>
        name === "activity" && attributes.get("android:name") === `.${className}`,
    );
  for (const element of [screen, application]) {
    const theme = element && parseReference(element.attributes.get("android:theme") ?? "");
    if (theme && theme.type === "style") return theme.name;
  }
  return STANDARD_THEME;
}

function childNamed(element: XmlElement, name: string): XmlElement | undefined {
  return childElements(element).find((child) => child.name === name);
}

/** Reads a theme by name, with the values that Android gives it when the author sets none. */
export function readTheme(project: SwbProject, values: ResourceValues, name: string): AppTheme {
  const { usesAppCompat } = collectAppFacts(project);
  // The name can also be that of a theme of Android or of a library.
  const { parent, items } = resolveStyle(values, name) ?? { parent: name, items: new Map() };
  const design = designOfTheme(parent);
  const isMaterial3 = design === "material3";
  const isDark = isDarkTheme(parent);

  const attributes = new Map(isDark ? DARK_TEXT : LIGHT_TEXT);
  const add = (entries: Iterable<readonly [string, string]>) => {
    for (const [name, value] of entries) attributes.set(name, value);
  };
  if (isMaterial3) {
    add(MATERIAL_3_COLORS.map(([name, light, dark]) => [name, isDark ? dark : light]));
    add(MATERIAL_3_LINKS);
  } else {
    add(isDark ? DARK_COLORS : LIGHT_COLORS);
  }
  if (design === "material2") add(isDark ? MATERIAL_2_DARK_COLORS : MATERIAL_2_LIGHT_COLORS);
  add(items);
  if (!attributes.has("windowBackground")) add([["windowBackground", "?attr/colorBackground"]]);
  const hasDarkAppBar = DARK_OVERLAY.test(resolveStyle(values, APP_BAR_THEME)?.parent ?? "");
  return { usesAppCompat, design, isMaterial3, isDark, hasDarkAppBar, attributes };
}

/** What the theme of the app is made from decides about the look. */
function designOfTheme(parent: string): Design {
  if (parent.includes("Material3")) return "material3";
  const isMaterial2 = parent.includes("MaterialComponents") && !parent.endsWith("Bridge");
  return isMaterial2 ? "material2" : "classic";
}

/** Most themes are dark when their name does not say another thing. Those of Material 3 are light. */
function isDarkTheme(name: string): boolean {
  if (name.includes("Material3")) return /\bDark\b/.test(name);
  const isKnown = /^Theme(?:\.(?:AppCompat|Material|MaterialComponents|Holo|Black)\b|$)/.test(name);
  return isKnown && !/Light|DayNight/.test(name);
}

const LIGHT_TEXT: readonly (readonly [string, string])[] = [
  ["textColorPrimary", "#de000000"],
  ["textColorSecondary", "#99000000"],
  ["textColorTertiary", "#8a000000"],
  ["textColorHint", "#99000000"],
  ["textColorPrimaryInverse", "#ffffff"],
  ["textColorSecondaryInverse", "#b3ffffff"],
  ["textColorLink", "?attr/colorAccent"],
  ["colorForeground", "#000000"],
];

const DARK_TEXT: readonly (readonly [string, string])[] = [
  ["textColorPrimary", "#ffffff"],
  ["textColorSecondary", "#b3ffffff"],
  ["textColorTertiary", "#b3ffffff"],
  ["textColorHint", "#b3ffffff"],
  ["textColorPrimaryInverse", "#de000000"],
  ["textColorSecondaryInverse", "#8a000000"],
  ["textColorLink", "?attr/colorAccent"],
  ["colorForeground", "#ffffff"],
];

/** The main colors of a theme that sets none. The generated theme names those of the project. */
const LIGHT_COLORS: readonly (readonly [string, string])[] = [
  ["colorPrimary", "#f5f5f5"],
  ["colorPrimaryDark", "#757575"],
  ["colorAccent", "#008577"],
  ["colorControlHighlight", "#1f000000"],
  ["colorControlNormal", "?attr/textColorSecondary"],
  ["colorControlActivated", "?attr/colorAccent"],
  ["colorBackground", "#fafafa"],
  ["colorBackgroundFloating", "#ffffff"],
  ["colorButtonNormal", "#d6d7d7"],
  ["colorSwitchThumbNormal", "#f1f1f1"],
  ["colorError", "#b00020"],
  ["colorPrimaryVariant", "#3700b3"],
  ["colorPrimarySurface", "?attr/colorPrimary"],
  ["colorSecondary", "#03dac6"],
  ["colorSecondaryVariant", "#018786"],
  ["colorSurface", "#ffffff"],
  ["colorOnPrimary", "#ffffff"],
  ["colorOnPrimarySurface", "?attr/colorOnPrimary"],
  ["colorOnSecondary", "#000000"],
  ["colorOnBackground", "#000000"],
  ["colorOnSurface", "#000000"],
  ["colorOnError", "#ffffff"],
];

const DARK_COLORS: readonly (readonly [string, string])[] = [
  ["colorPrimary", "#212121"],
  ["colorPrimaryDark", "#000000"],
  ["colorAccent", "#80cbc4"],
  ["colorControlHighlight", "#33ffffff"],
  ["colorControlNormal", "?attr/textColorSecondary"],
  ["colorControlActivated", "?attr/colorAccent"],
  ["colorBackground", "#303030"],
  ["colorBackgroundFloating", "#424242"],
  ["colorButtonNormal", "#5a595b"],
  ["colorSwitchThumbNormal", "#bdbdbd"],
  ["colorError", "#cf6679"],
  ["colorPrimaryVariant", "#3700b3"],
  ["colorPrimarySurface", "?attr/colorSurface"],
  ["colorSecondary", "#03dac6"],
  ["colorSecondaryVariant", "#03dac6"],
  ["colorSurface", "#121212"],
  ["colorOnPrimary", "#000000"],
  ["colorOnPrimarySurface", "?attr/colorOnSurface"],
  ["colorOnSecondary", "#000000"],
  ["colorOnBackground", "#ffffff"],
  ["colorOnSurface", "#ffffff"],
  ["colorOnError", "#000000"],
];

/** What the themes of Material 2 have in another color than those of AppCompat. */
const MATERIAL_2_LIGHT_COLORS: readonly (readonly [string, string])[] = [
  ["colorPrimary", "#6200ee"],
  ["colorPrimaryDark", "#3700b3"],
  ["colorAccent", "?attr/colorSecondary"],
  ["colorBackground", "#ffffff"],
  ["windowBackground", "#fafafa"],
];

const MATERIAL_2_DARK_COLORS: readonly (readonly [string, string])[] = [
  ["colorPrimary", "#ba86fc"],
  ["colorPrimaryDark", "#000000"],
  ["colorAccent", "?attr/colorSecondary"],
  ["colorBackground", "#121212"],
  ["windowBackground", "#303030"],
];

const MATERIAL_3_LINKS: readonly (readonly [string, string])[] = [
  ["colorPrimaryDark", "?attr/colorPrimary"],
  ["colorPrimaryVariant", "?attr/colorPrimary"],
  ["colorSecondaryVariant", "?attr/colorSecondary"],
  ["colorAccent", "?attr/colorSecondary"],
  ["colorControlNormal", "?attr/colorOnSurfaceVariant"],
  ["colorControlActivated", "?attr/colorAccent"],
  ["colorControlHighlight", "#1f000000"],
  ["colorBackgroundFloating", "?attr/colorSurface"],
  ["textColorPrimary", "?attr/colorOnSurface"],
  ["textColorSecondary", "?attr/colorOnSurfaceVariant"],
  ["textColorTertiary", "?attr/colorOnSurfaceVariant"],
];

/** The name, the light and the dark color of the standard palette of Material 3. */
const MATERIAL_3_COLORS: readonly (readonly [string, string, string])[] = [
  ["colorBackground", "#fef7ff", "#141218"],
  ["colorButtonNormal", "#d6d7d7", "#5a595b"],
  ["colorError", "#b3261e", "#f2b8b5"],
  ["colorErrorContainer", "#f9dedc", "#8c1d18"],
  ["colorOnBackground", "#1d1b20", "#e6e0e9"],
  ["colorOnError", "#ffffff", "#601410"],
  ["colorOnErrorContainer", "#410e0b", "#f9dedc"],
  ["colorOnPrimary", "#ffffff", "#381e72"],
  ["colorOnPrimaryContainer", "#21005d", "#eaddff"],
  ["colorOnSecondary", "#ffffff", "#332d41"],
  ["colorOnSecondaryContainer", "#1d192b", "#e8def8"],
  ["colorOnSurface", "#1d1b20", "#e6e0e9"],
  ["colorOnSurfaceInverse", "#f5eff7", "#322f35"],
  ["colorOnSurfaceVariant", "#49454f", "#cac4d0"],
  ["colorOnTertiary", "#ffffff", "#492532"],
  ["colorOnTertiaryContainer", "#31111d", "#ffd8e4"],
  ["colorOutline", "#79747e", "#938f99"],
  ["colorOutlineVariant", "#cac4d0", "#49454f"],
  ["colorPrimary", "#6750a4", "#d0bcff"],
  ["colorPrimaryContainer", "#eaddff", "#4f378b"],
  ["colorPrimaryInverse", "#d0bcff", "#6750a4"],
  ["colorSecondary", "#625b71", "#ccc2dc"],
  ["colorSecondaryContainer", "#e8def8", "#4a4458"],
  ["colorSurface", "#fef7ff", "#141218"],
  ["colorSurfaceBright", "#fef7ff", "#3b383e"],
  ["colorSurfaceContainer", "#f3edf7", "#211f26"],
  ["colorSurfaceContainerHigh", "#ece6f0", "#2b2930"],
  ["colorSurfaceContainerHighest", "#e6e0e9", "#36343b"],
  ["colorSurfaceContainerLow", "#f7f2fa", "#1d1b20"],
  ["colorSurfaceContainerLowest", "#ffffff", "#0f0d13"],
  ["colorSurfaceDim", "#ded8e1", "#141218"],
  ["colorSurfaceInverse", "#322f35", "#e6e0e9"],
  ["colorSurfaceVariant", "#e7e0ec", "#49454f"],
  ["colorSwitchThumbNormal", "#f1f1f1", "#bdbdbd"],
  ["colorTertiary", "#7d5260", "#efb8c8"],
  ["colorTertiaryContainer", "#ffd8e4", "#633b48"],
  ["textColorHint", "#991d1b20", "#dee6e0e9"],
];
