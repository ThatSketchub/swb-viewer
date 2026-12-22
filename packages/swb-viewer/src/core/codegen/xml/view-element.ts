/** Turns the views of a layout into XML elements. */
import type { ViewNode } from "../../types";
import { inHashMapOrder } from "../java-text";
import { simpleTagName, xmlElement, type XmlAttribute, type XmlElement } from "./element";
import { readTypedAttributes, type TypedAttributes } from "./typed-attributes";
import {
  canHoldViews,
  floatingButtonAttributes,
  viewAttributes,
  type ViewSurroundings,
} from "./view-attributes";

/** What all views of a layout share while the layout is built. */
export interface LayoutBuild extends ViewSurroundings {
  /** Whether the first collapsing toolbar belongs around the toolbar of the screen. */
  takesCollapsingToolbar: boolean;
  /** That collapsing toolbar, as soon as it was found. */
  collapsingToolbar: XmlElement | null;
}

/** Far deeper than real layouts go. Android itself cannot show views that are nested so deeply. */
const MAX_DEPTH = 100;

/** Adds views to an element, with everything that is inside them. */
export function addViews(
  parent: XmlElement,
  views: readonly ViewNode[],
  build: LayoutBuild,
  depth = 1,
): void {
  if (depth > MAX_DEPTH) return;
  for (const view of views) {
    const element = viewElement(view, build, depth);
    const isTaken =
      build.takesCollapsingToolbar &&
      build.collapsingToolbar === null &&
      simpleTagName(element.name) === "CollapsingToolbarLayout";
    if (isTaken) build.collapsingToolbar = element;
    else parent.children.push(element);
  }
}

/** The element of a view, with the views inside it. */
export function viewElement(view: ViewNode, build: LayoutBuild, depth = 1): XmlElement {
  const typed = readTypedAttributes(view.inject);
  const tag = view.convert === "" ? view.className : view.convert.replaceAll(" ", "");
  const attributes: XmlAttribute[] = [...viewAttributes(view, tag, typed, build)];
  if (view.inject !== "") attributes.push(view.inject.replaceAll(" ", ""));
  attributes.push(...placeInParent(view), ...listItem(view, typed));

  const element = xmlElement(tag, attributes, [], { viewId: view.id });
  if (canHoldViews(view)) addViews(element, view.children, build, depth + 1);
  return element;
}

const REFERENCES_TO_VIEWS: ReadonlySet<string> = new Set([
  "android:layout_above",
  "android:layout_below",
  "android:layout_alignStart",
  "android:layout_alignEnd",
  "android:layout_alignLeft",
  "android:layout_alignRight",
  "android:layout_alignTop",
  "android:layout_alignBottom",
  "android:layout_alignBaseline",
  "android:layout_toStartOf",
  "android:layout_toEndOf",
  "android:layout_toLeftOf",
  "android:layout_toRightOf",
]);

/** Where the view is in a RelativeLayout, among other things. */
function placeInParent({ parentAttributes }: ViewNode): XmlAttribute[] {
  return inHashMapOrder(Object.keys(parentAttributes)).map((name) => {
    const value = parentAttributes[name] ?? "";
    return [name, REFERENCES_TO_VIEWS.has(name) ? `@id/${value}` : value];
  });
}

const LISTS: ReadonlySet<string> = new Set([
  "ListView",
  "GridView",
  "Spinner",
  "RecyclerView",
  "ViewPager",
]);

/** Tells the layout editor of Android Studio what the items of a list look like. */
function listItem({ className, customView }: ViewNode, typed: TypedAttributes): XmlAttribute[] {
  const isKnown = customView !== "" && customView !== "none";
  if (!LISTS.has(className) || !isKnown || typed.names.has("listitem")) return [];
  return [["tools:listitem", `@layout/${customView}`]];
}

const FLOATING_BUTTON = "com.google.android.material.floatingactionbutton.FloatingActionButton";

/** What a screen has when it was saved without its floating action button. */
const DEFAULT_FLOATING_BUTTON: readonly XmlAttribute[] = [
  ["android:id", "@+id/_fab"],
  ["android:layout_width", "wrap_content"],
  ["android:layout_height", "wrap_content"],
  ["android:layout_margin", "16dp"],
  ["android:layout_gravity", "right|bottom"],
];

/** The element of the floating action button. `view` is `null` when the author never changed it. */
export function floatingButtonElement(
  view: ViewNode | null,
  injections: readonly string[],
  { bannerAdUnitId }: LayoutBuild,
): XmlElement {
  if (!view) return xmlElement(FLOATING_BUTTON, [...DEFAULT_FLOATING_BUTTON, ...injections]);

  const typed = readTypedAttributes(view.inject);
  const own = view.id === "_fab" ? injections : [];
  const attributes = floatingButtonAttributes(view, typed, own, bannerAdUnitId);
  return xmlElement(FLOATING_BUTTON, attributes, [], { viewId: view.id });
}
