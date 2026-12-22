/** What Sketchware Pro puts around the layout of a screen that uses AppCompat. */
import type { ScreenFile } from "../../types";
import { INLINE, xmlElement, type XmlElement } from "./element";
import type { ScreenInjections } from "./screen-injections";

/** What the frame around a layout is made of. */
export interface FrameParts {
  screen: ScreenFile;
  usesMaterial3: boolean;
  injections: ScreenInjections;
  /** A collapsing toolbar from the layout. The toolbar goes into it instead of into the app bar. */
  collapsingToolbar: XmlElement | null;
  /** What floats over the layout, such as the floating action button. */
  floating: XmlElement[];
}

/** Puts the toolbar, the floating action button and the drawer around the root of a layout. */
export function frameScreen(root: XmlElement, parts: FrameParts): XmlElement {
  const { screen, floating } = parts;
  const content = screen.hasToolbar || screen.hasFab ? coordinatorAround(root, parts) : root;
  content.children.push(...floating);
  return screen.hasDrawer ? drawerAround(content, parts) : content;
}

function coordinatorAround(root: XmlElement, parts: FrameParts): XmlElement {
  const { screen, injections } = parts;
  if (screen.hasToolbar && !hasAttribute(root, "app:layout_behavior")) {
    root.attributes.push(["app:layout_behavior", "@string/appbar_scrolling_view_behavior"]);
  }
  return xmlElement(
    "androidx.coordinatorlayout.widget.CoordinatorLayout",
    [["android:id", "@+id/_coordinator"], ...injections.coordinatorlayout],
    screen.hasToolbar ? [appBar(parts), root] : [root],
  );
}

function appBar({ usesMaterial3, injections, collapsingToolbar }: FrameParts): XmlElement {
  const toolbar = xmlElement(
    usesMaterial3
      ? "com.google.android.material.appbar.MaterialToolbar"
      : "androidx.appcompat.widget.Toolbar",
    [["android:id", "@+id/_toolbar"], ...injections.toolbar],
  );
  collapsingToolbar?.children.push(toolbar);
  return xmlElement(
    "com.google.android.material.appbar.AppBarLayout",
    [["android:id", "@+id/_app_bar"], ...injections.appbarlayout],
    [collapsingToolbar ?? toolbar],
  );
}

function drawerAround(content: XmlElement, { screen, injections }: FrameParts): XmlElement {
  const drawerLayout = xmlElement(
    "include",
    [
      ["layout", `@layout/_drawer_${screen.name}`],
      ["android:id", "@+id/drawer"],
    ],
    [],
    INLINE,
  );
  const drawer = xmlElement(
    "LinearLayout",
    [["android:id", "@+id/_nav_view"], ...injections.navigationdrawer],
    [drawerLayout],
  );
  return xmlElement(
    "androidx.drawerlayout.widget.DrawerLayout",
    [["android:id", "@+id/_drawer"], ...injections.drawerlayout],
    [content, drawer],
  );
}

function hasAttribute({ attributes }: XmlElement, name: string): boolean {
  return attributes.some((attribute) => typeof attribute !== "string" && attribute[0] === name);
}
