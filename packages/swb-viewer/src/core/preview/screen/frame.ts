/** Puts the bars of the phone and of the app around a layout, as they are when it opens. */
import { readScreenInjections, type ScreenInjections } from "../../codegen/xml/screen-injections";
import { ViewType } from "../../tables/view-types";
import type { LayoutFile, ScreenFile, ViewNode } from "../../types";
import type { LayoutBuilder } from "../layout/build";
import type { FinalLayout } from "../layout/final-layouts";
import type { LayoutNode } from "../layout/node";
import { drawToolbar, TOOLBAR_SIDE, toolbarTitleSize } from "../layout/toolbar";
import { readInjectedAttributes } from "../resources/attributes";
import { isInvisible } from "../resources/colors";
import type { ProjectResources } from "../resources/resources";
import { APP_BAR_THEME } from "../resources/theme";
import type { PreviewContext } from "../types";
import type { Size } from "../widget";
import type { LabelStyle } from "../widgets/label";
import { drawLabel } from "../widgets/label";
import type { BarChanges } from "./bar-changes";
import { drawStatusBar, STATUS_BAR_HEIGHT } from "./status-bar";

/** What every part of a screen is made with. */
export interface FrameParts {
  context: PreviewContext;
  resources: ProjectResources;
  builder: LayoutBuilder;
}

/** A phone that shows `content` below its status bar. */
export function buildPhone(
  content: LayoutNode,
  statusBarColor: string | null,
  { context, resources, builder }: FrameParts,
): LayoutNode {
  const phone = builder.buildPart("screen", "LinearLayout", {
    ...FULL_SIZE,
    "android:orientation": "vertical",
    "android:background": resources.theme.attributes.get("windowBackground") ?? "#ffffff",
  });
  phone.label = "Screen";
  phone.children = [content];
  if (statusBarColor === null) return phone;

  const statusBar = builder.buildPart("status-bar", "Status bar", {
    "android:layout_width": "match_parent",
    "android:layout_height": `${STATUS_BAR_HEIGHT}dp`,
  });
  statusBar.draw = ({ width }) => drawStatusBar(width, statusBarColor, context);
  phone.children = [statusBar, content];

  if (content.children[0]?.label === "AppBarLayout") {
    // Where the two bars meet, the edge can fall between two pixels of the browser. The color goes
    // on behind the lower bar, so that the light window does not shine through.
    const { draw } = phone;
    phone.draw = (node) => [
      ...draw(node),
      {
        kind: "rect",
        x: 0,
        y: STATUS_BAR_HEIGHT,
        width: node.width,
        height: 1,
        fill: statusBarColor,
      },
    ];
  }
  return phone;
}

const FULL_SIZE = {
  "android:layout_width": "match_parent",
  "android:layout_height": "match_parent",
};

/** The color behind the time and the battery. `null` for a screen without a status bar. */
export function readStatusBarColor(
  screen: ScreenFile | undefined,
  changes: BarChanges,
  { color, theme }: ProjectResources,
): string | null {
  if (screen?.isFullscreen) return null;
  const window = color(theme.attributes.get("windowBackground") ?? "") ?? "#ffffff";
  const chosen = changes.statusBarColor ?? theme.attributes.get("statusBarColor");
  const standard = theme.isMaterial3 ? null : color("?attr/colorPrimaryDark");
  const result = (chosen && color(chosen)) || standard;
  return result && !isInvisible(result) ? result : window;
}

/** The layout of a screen with its toolbar and its floating action button. */
export function buildActivity(
  { file, isFromXml }: FinalLayout,
  screen: ScreenFile,
  changes: BarChanges,
  phone: Size,
  parts: FrameParts,
): LayoutNode {
  const root = parts.builder.buildLayout(file);
  // The finished XML has the bars in it already, unless they come from Android.
  if (!isFromXml || !parts.resources.theme.usesAppCompat) {
    return addBars(root, file, screen, changes, phone, parts);
  }
  const toolbar = findNode(root, ({ id }) => id === "_toolbar");
  if (!toolbar) return root;
  const bar = findNode(root, ({ id }) => id === "_app_bar");
  const folding = findNode(root, ({ label }) => label === FOLDING_BAR);
  fillToolbar(toolbar, bar, folding, screen, changes, phone, parts);
  return root;
}

function addBars(
  root: LayoutNode,
  file: LayoutFile,
  screen: ScreenFile,
  changes: BarChanges,
  phone: Size,
  parts: FrameParts,
): LayoutNode {
  const { context, resources, builder } = parts;
  const { usesAppCompat } = resources.theme;
  const injections = readScreenInjections(context.project, screen.name);
  // The app moves the first folding bar of a layout around the toolbar of the screen. That one stays
  // where it is when the code hides the toolbar in it.
  const folding =
    usesAppCompat && screen.hasToolbar
      ? takeNode(root, ({ label }) => label === FOLDING_BAR)
      : null;
  const hasAppBar = folding !== null || (screen.hasToolbar && !changes.hidesToolbar);

  const floating = usesAppCompat ? buildFloating(file.fab, screen, injections, builder) : [];
  if (!hasAppBar && !(usesAppCompat && screen.hasFab)) {
    root.children.push(...floating);
    return root;
  }

  const coordinator = builder.buildPart(
    "coordinator",
    "CoordinatorLayout",
    attributesOf(injections.coordinatorlayout),
  );
  coordinator.children = [root, ...floating];
  if (!hasAppBar) return coordinator;

  // The content starts below the bar, unless the author chose another behavior.
  root.settings.attributes = new Map([
    ["app:layout_behavior", "@string/appbar_scrolling_view_behavior"],
    ...root.settings.attributes,
  ]);
  const bar = builder.buildPart("app-bar", "AppBarLayout", attributesOf(injections.appbarlayout));
  // The names that the bars have in the app. Other views can refer to them.
  bar.id = "_app_bar";
  const toolbar = builder.buildPart("toolbar", "Toolbar", attributesOf(injections.toolbar));
  toolbar.id = "_toolbar";
  folding?.children.push(toolbar);
  bar.children = [folding ?? toolbar];
  fillToolbar(toolbar, bar, folding, screen, changes, phone, parts);
  coordinator.children.unshift(bar);
  return coordinator;
}

/** The floating action button. Authors can turn it into a navigation bar, which is always there. */
function buildFloating(
  view: ViewNode | null,
  screen: ScreenFile,
  injections: ScreenInjections,
  builder: LayoutBuilder,
): LayoutNode[] {
  if (!view || !(screen.hasFab || view.type === ViewType.BottomNavigationView)) return [];
  if (!screen.hasFab) return [builder.buildView(view)];

  const inject = [view.inject, ...injections.floatingactionbutton].join("\n");
  const button = builder.buildView({ ...view, inject });
  // Unlike other views, it always gets the place that the project saves for it.
  button.settings.layoutGravity ||= view.layout.layoutGravity;
  button.view = view;
  return [button];
}

/** A CollapsingToolbarLayout is higher than its toolbar, and gets lower while somebody scrolls. */
const FOLDING_BAR = "CollapsingToolbarLayout";
/** The height of the standard toolbar on a phone that lies on its side. */
const LYING_HEIGHT = 48;
const LYING_TITLE_SIZE = 14;

/** Shows the title and the button of the screen in its toolbar, or hides it when the code does. */
function fillToolbar(
  toolbar: LayoutNode,
  bar: LayoutNode | null,
  folding: LayoutNode | null,
  screen: ScreenFile,
  changes: BarChanges,
  phone: Size,
  { context, resources, builder }: FrameParts,
): void {
  const { settings } = toolbar;
  if (changes.hidesToolbar) {
    settings.visibility = "gone";
    return;
  }

  const { usesAppCompat, isMaterial3, hasDarkAppBar } = resources.theme;
  const isLying = phone.width > phone.height && !isMaterial3;
  if (isLying && settings.attributes.get("android:layout_height") === "?attr/actionBarSize") {
    settings.height = LYING_HEIGHT;
    settings.minHeight = 0;
  }

  // The author can take the theme away from the bar, and then the colors of the app count.
  const hasOwnTheme = bar?.settings.attributes.get("android:theme") === `@style/${APP_BAR_THEME}`;
  const isWhite = !isMaterial3 || (hasOwnTheme && hasDarkAppBar);
  const color = (name: string) => (!isWhite && resources.color(`?attr/${name}`)) || "#ffffff";
  const titleStyle: LabelStyle = {
    ...toolbarTitleSize(resources.theme),
    ...(isLying && { size: LYING_TITLE_SIZE }),
    color: color("colorOnSurface"),
  };
  const title = context.text(changes.title ?? context.project.info.appName);
  // Without AppCompat, the bar comes from Android and has no button.
  const button = usesAppCompat && !changes.hidesBackButton ? buttonFor(screen) : null;
  const isTitleBelow =
    folding !== null && folding.settings.attributes.get("app:titleEnabled") !== "false";
  if (isTitleBelow) folding.children.push(buildLargeTitle(title, titleStyle, context, builder));

  const { draw } = toolbar;
  const content = {
    title: isTitleBelow ? "" : title,
    titleX: button ? (isMaterial3 ? 60 : 72) : TOOLBAR_SIDE,
    titleStyle,
    button,
    buttonColor: color("colorOnSurfaceVariant"),
  };
  toolbar.draw = (node) => [...draw(node), ...drawToolbar(node, content, context)];
}

function buttonFor({ hasDrawer }: ScreenFile): "back" | "menu" {
  return hasDrawer ? "menu" : "back";
}

const LARGE_TITLE_SIZE = 34;
const LARGE_TITLE_SIDE = 32;

/** The title in the lower left corner of a folding bar, over everything else in it. */
function buildLargeTitle(
  title: string,
  { color }: LabelStyle,
  context: PreviewContext,
  builder: LayoutBuilder,
): LayoutNode {
  const part = builder.buildPart("large-title", "Title", FULL_SIZE);
  const placement = { horizontal: "start", vertical: "end" } as const;
  part.draw = ({ width, height }) => {
    const area = {
      x: LARGE_TITLE_SIDE,
      y: 0,
      width: Math.max(0, width - LARGE_TITLE_SIDE * 2),
      height: Math.max(0, height - LARGE_TITLE_SIDE),
    };
    return drawLabel(context, title, area, { size: LARGE_TITLE_SIZE, color, placement });
  };
  return part;
}

function findNode(
  { children }: LayoutNode,
  isWanted: (node: LayoutNode) => boolean,
): LayoutNode | null {
  for (const child of children) {
    const found = isWanted(child) ? child : findNode(child, isWanted);
    if (found) return found;
  }
  return null;
}

/** Finds a node and takes it out of the one that it is in. */
function takeNode(
  { children }: LayoutNode,
  isWanted: (node: LayoutNode) => boolean,
): LayoutNode | null {
  for (const [index, child] of children.entries()) {
    if (isWanted(child)) return children.splice(index, 1)[0]!;
    const found = takeNode(child, isWanted);
    if (found) return found;
  }
  return null;
}

const SCRIM = "#99000000";

/** The panel at the side of a screen, over the dimmed screen that it belongs to. */
export function buildDrawer(
  file: LayoutFile,
  screenName: string,
  { context, builder }: FrameParts,
): LayoutNode {
  const { navigationdrawer } = readScreenInjections(context.project, screenName);
  const panel = builder.buildPart("drawer", "Drawer", attributesOf(navigationdrawer));
  panel.children = [builder.buildLayout(file)];
  const screen = builder.buildPart("dimmed-screen", "Dimmed screen", {
    ...FULL_SIZE,
    "android:background": SCRIM,
  });
  screen.children = [panel];
  return screen;
}

function attributesOf(texts: readonly string[]): Record<string, string> {
  return Object.fromEntries(readInjectedAttributes(texts.join("\n")));
}
