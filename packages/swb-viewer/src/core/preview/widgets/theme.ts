/** Which look the widgets of an app have, and in which colors. */
import type { Design } from "../resources/theme";
import type { CssColor, PreviewContext } from "../types";

/** What the widgets want to know about the theme. */
export interface WidgetTheme {
  design: Design;
  isDark: boolean;
  /** What is left of the opacity when a view is disabled. */
  disabledOpacity: number;
  /** A color of the theme, by the name that Android gives it. */
  color(name: ThemeColor): CssColor;
}

/** The colors of the theme that the widgets use. */
export type ThemeColor = keyof typeof STANDARD_COLORS;

/** For a theme that does not say. The second half only exists in Material 3. */
const STANDARD_COLORS = {
  textColorPrimary: "#000000de",
  textColorSecondary: "#00000099",
  textColorTertiary: "#0000008a",
  textColorHint: "#00000099",
  colorPrimary: "#2196f3",
  colorAccent: "#2196f3",
  colorControlNormal: "#2196f3",
  colorControlActivated: "#2196f3",
  colorButtonNormal: "#d6d7d7",
  colorSwitchThumbNormal: "#f1f1f1",
  colorOnPrimary: "#ffffff",
  colorSecondary: "#03dac6",
  colorOnSecondary: "#000000",
  colorSurface: "#ffffff",
  colorOnSurface: "#000000",

  colorPrimaryContainer: "#eaddff",
  colorOnPrimaryContainer: "#21005d",
  colorSecondaryContainer: "#e8def8",
  colorOnSecondaryContainer: "#1d192b",
  colorTertiaryContainer: "#ffd8e4",
  colorOnTertiaryContainer: "#31111d",
  colorSurfaceContainerLow: "#f7f2fa",
  colorSurfaceContainer: "#f3edf7",
  colorSurfaceContainerHigh: "#ece6f0",
  colorSurfaceContainerHighest: "#e6e0e9",
  colorOnSurfaceVariant: "#49454f",
  colorOutline: "#79747e",
  colorOutlineVariant: "#cac4d0",
} as const;

/** The theme of the screen, as the widgets see it. */
export function themeOf(context: PreviewContext): WidgetTheme {
  const { design, isDark } = context.resources.theme;
  return {
    design,
    isDark,
    disabledOpacity: design === "material3" ? 0.38 : isDark ? 0.3 : 0.26,
    color: (name) => context.color(`?attr/${name}`) ?? STANDARD_COLORS[name],
  };
}
