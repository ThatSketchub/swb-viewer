/** The files in `res/values` that every app has: its name, its colors and its themes. */
import type { ProjectInfo, SwbProject } from "../../types";
import type { AppFacts } from "../facts";
import { javaTrim } from "../java-text";
import { INLINE, printXml, xmlElement, type XmlElement } from "./element";

/** The file `strings.xml` with the name of the app. */
export function stringsToXml({ info }: SwbProject): string {
  const attributes = [["name", "app_name"] as const, ["translatable", "false"] as const];
  return resources([
    xmlElement("string", attributes, [], {
      ...INLINE,
      text: withoutQuotes(javaTrim(info.appName)),
    }),
  ]);
}

function withoutQuotes(text: string): string {
  const start = text.startsWith('"') ? 1 : 0;
  const end = text.length > start && text.endsWith('"') ? text.length - 1 : text.length;
  return text.slice(start, end);
}

const THEME_COLORS = {
  colorPrimary: "primary",
  colorPrimaryDark: "primaryDark",
  colorAccent: "accent",
  colorControlHighlight: "controlHighlight",
  colorControlNormal: "controlNormal",
} as const satisfies Record<string, keyof ProjectInfo["colors"]>;

/** The file `colors.xml` with the colors of the theme. */
export function colorsToXml({ info }: SwbProject): string {
  const colors = Object.entries(THEME_COLORS).map(([name, key]) => {
    const solid = (info.colors[key] & 0xffffff).toString(16).padStart(6, "0").toUpperCase();
    return xmlElement("color", [["name", name]], [], { text: `#${solid}` });
  });
  return resources(colors);
}

/** The file `styles.xml` with the themes of the app. */
export function stylesToXml(project: SwbProject, facts: AppFacts): string {
  if (facts.usesMaterial3) return resources(material3Styles(project));
  if (facts.usesAppCompat) return resources(appCompatStyles(project));
  return resources(plainStyles());
}

type StyleItem = readonly [name: string, value: string];

const FULL_SCREEN_ITEMS: readonly StyleItem[] = [
  ["android:windowFullscreen", "true"],
  ["android:windowContentOverlay", "@null"],
];
const ACTION_BAR_ITEMS: readonly StyleItem[] = [
  ["windowActionBar", "true"],
  ["windowNoTitle", "false"],
];

function material3Styles({ libraries }: SwbProject): XmlElement[] {
  const { theme } = libraries.compat.configurations;
  const themeName = typeof theme === "string" ? theme : "";
  return [
    style("AppTheme", `Theme.Material3.${themeName}.NoActionBar`, [
      ["android:statusBarColor", "@android:color/transparent"],
      ["android:navigationBarColor", "@android:color/transparent"],
      ["android:windowLightStatusBar", "?attr/isLightTheme"],
    ]),
    style("AppTheme.FullScreen", "AppTheme", FULL_SCREEN_ITEMS),
    style("AppTheme.AppBarOverlay", "ThemeOverlay.Material3"),
    style("AppTheme.PopupOverlay", "ThemeOverlay.Material3"),
    style("AppTheme.DebugActivity", "AppTheme", ACTION_BAR_ITEMS),
  ];
}

function appCompatStyles({ settings }: SwbProject): XmlElement[] {
  const bridge = settings.enable_bridgeless_themes === "true" ? "" : ".Bridge";
  return [
    style("AppTheme", `Theme.MaterialComponents.Light.NoActionBar${bridge}`, [
      ["colorOnPrimary", "@android:color/white"],
      ...themeColorItems(""),
    ]),
    style("AppTheme.FullScreen", "AppTheme", FULL_SCREEN_ITEMS),
    style("AppTheme.AppBarOverlay", "ThemeOverlay.MaterialComponents.Dark.ActionBar"),
    style("AppTheme.PopupOverlay", "ThemeOverlay.MaterialComponents.Light"),
    style("AppTheme.DebugActivity", "AppTheme", [
      ["actionBarStyle", "@style/ThemeOverlay.MaterialComponents.ActionBar.Primary"],
      ["actionBarTheme", "@style/Widget.MaterialComponents.ActionBar.Primary"],
      ...ACTION_BAR_ITEMS,
    ]),
  ];
}

function plainStyles(): XmlElement[] {
  const colors = themeColorItems("android:");
  const parent = "@android:style/Theme.Material.Light";
  return [
    style("AppTheme", `${parent}.DarkActionBar`, colors),
    style("FullScreen", `${parent}.NoActionBar.Fullscreen`, colors),
    style("NoActionBar", `${parent}.NoActionBar`, colors),
    style("NoStatusBar", "AppTheme", [["android:windowFullscreen", "true"]]),
    style("AppTheme.DebugActivity", "AppTheme"),
  ];
}

function themeColorItems(prefix: string): StyleItem[] {
  return Object.keys(THEME_COLORS).map((name) => [`${prefix}${name}`, `@color/${name}`]);
}

function style(name: string, parent: string, items: readonly StyleItem[] = []): XmlElement {
  return xmlElement(
    "style",
    [
      ["name", name],
      ["parent", parent],
    ],
    items.map(([item, value]) => xmlElement("item", [["name", item]], [], { text: value })),
    INLINE,
  );
}

function resources(children: XmlElement[]): string {
  return printXml(xmlElement("resources", [], children));
}
