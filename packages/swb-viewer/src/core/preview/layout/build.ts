/** Turns the views of a layout into the nodes that the engine measures and places. */
import type { LayoutFile, ViewNode } from "../../types";
import {
  readExtraAttributes,
  toExtraAttributes,
  type ExtraAttributes,
} from "../resources/attributes";
import { drawablePadding, drawableSize } from "../resources/drawable-shapes";
import type { Drawable } from "../resources/drawables";
import { formatCount } from "../resources/numbers";
import type { ProjectResources } from "../resources/resources";
import type { PreviewContext } from "../types";
import type { Widget, WidgetInput } from "../widget";
import { listItemsOf, widgetFor } from "../widgets";
import { attribute, sizeAttribute } from "../widgets/attributes";
import { chosenBackground, drawBackground, drawChosenBackground } from "../widgets/background";
import { simpleClassName } from "../widgets/class-name";
import { styleAppBar } from "./app-bar";
import type { Arrangements } from "./arrangement";
import { styleCard } from "./card";
import { findContainer, UNKNOWN_CONTAINER, type ContainerKind } from "./containers";
import type { FinalLayouts } from "./final-layouts";
import { fillingLayout } from "./frame";
import { horizontalAlignment } from "./gravity";
import { createListLayout, drawDividers, type ListArrangement } from "./list";
import { createNode, type LayoutNode, type LayoutRun } from "./node";
import { MATCH_PARENT, readSettings, WRAP_CONTENT, type ViewSettings } from "./settings";
import { styleTextInput } from "./text-input";
import { styleToolbar } from "./toolbar";
import { widgetContainer } from "./widget-container";

/** Deeper views would only make the picture slow. No real screen comes close to these numbers. */
const MAX_DEPTH = 60;
const MAX_VIEWS = 5_000;
/** How often a layout can show another one, for example a list inside the row of a list. */
const MAX_NESTED_LAYOUTS = 3;
/** More names than this in one note are too many to read. */
const MAX_NAMES = 5;

/** What the root of a layout is when the author did not change it. */
const FULL_SIZE = {
  "android:layout_width": "match_parent",
  "android:layout_height": "match_parent",
};

/** Makes the nodes for one picture. */
export interface LayoutBuilder {
  /** The root of a layout with all its views. */
  buildLayout(file: LayoutFile): LayoutNode;
  buildView(view: ViewNode): LayoutNode;
  /** A part of the screen that has no view, described like an element of a layout file. */
  buildPart(name: string, className: string, attributes: Record<string, string>): LayoutNode;
  /** Adds what was left out to the notes. Call it when everything is built. */
  finish(): void;
}

/** What all parts of one picture share while it is built. */
interface Build {
  context: PreviewContext;
  resources: ProjectResources;
  layouts: FinalLayouts;
  arrangements: Arrangements;
  run: LayoutRun;
  /** How many nodes asked for the same key. */
  usedKeys: Map<string, number>;
  viewCount: number;
  guessedClasses: Set<string>;
  hiddenViews: Set<string>;
}

/** Where in the picture a view is. */
interface Place {
  /** Begins the key of everything in the same layout. */
  path: string;
  depth: number;
  /** How many layouts are around this one. */
  nesting: number;
}

/** A view together with what was read about it. */
interface Subject {
  view: ViewNode;
  /** The class name, without its package. */
  label: string;
  extra: ExtraAttributes;
  input: WidgetInput;
}

const OUTSIDE: Place = { path: "", depth: 0, nesting: 0 };

/** Makes the nodes of one picture. */
export function createLayoutBuilder(
  context: PreviewContext,
  resources: ProjectResources,
  layouts: FinalLayouts,
  arrangements: Arrangements,
  run: LayoutRun,
): LayoutBuilder {
  const build: Build = {
    context,
    resources,
    layouts,
    arrangements,
    run,
    usedKeys: new Map(),
    viewCount: 0,
    guessedClasses: new Set(),
    hiddenViews: new Set(),
  };
  return {
    buildLayout: (file) => buildRoot(build, file, OUTSIDE),
    buildView: (view) => buildView(build, view, OUTSIDE),
    buildPart: (name, className, attributes) => buildPart(build, name, className, attributes),
    finish() {
      for (const name of build.guessedClasses) run.notes.add(guessNote(name));
      if (build.hiddenViews.size > 0) run.notes.add(hiddenNote([...build.hiddenViews]));
    },
  };
}

/** The id of a view, with a number when another view has the same one. */
function createKey(build: Build, path: string, name: string): string {
  const key = path + (name || "view");
  const count = (build.usedKeys.get(key) ?? 0) + 1;
  build.usedKeys.set(key, count);
  return count === 1 ? key : createKey(build, "", `${key}#${count}`);
}

// ---------------------------------------------------------------------------------------------
// Layouts

function buildRoot(build: Build, file: LayoutFile, place: Place, name = "root"): LayoutNode {
  const { context, resources } = build;
  const { className, attributes } = file.root;
  const node = buildPart(build, name, className, { ...FULL_SIZE, ...attributes }, place.path);
  noteGuess(build, node.label, findContainer(node.label) ?? UNKNOWN_CONTAINER, file.views);
  node.children = buildChildren(build, file.views, { ...place, depth: place.depth + 1 });
  if (node.label === "DrawerLayout") closeDrawers(build, node, place);
  if (node.label.endsWith("Toolbar")) {
    styleToolbar(node, { attributes: node.settings.attributes, context }, resources);
  }
  return node;
}

function buildPart(
  build: Build,
  name: string,
  className: string,
  attributes: Record<string, string>,
  path = "",
): LayoutNode {
  const { resources, run } = build;
  const label = className.slice(className.lastIndexOf(".") + 1);
  const { container, scroll } = findContainer(label) ?? UNKNOWN_CONTAINER;
  const written = attributes["android:background"];
  const background = written === undefined ? null : resources.drawable(written);
  const settings = readWithBackground(null, toExtraAttributes(attributes), background, resources);
  const node = createNode({
    key: createKey(build, path, name),
    label,
    id: name,
    settings,
    container,
    scroll,
    draw: ({ width, height }) => drawBackground(background, width, height, settings.elevation),
    run,
  });
  if (label === "AppBarLayout") styleAppBar(node, written !== undefined, resources);
  return node;
}

function buildChildren(build: Build, views: readonly ViewNode[], place: Place): LayoutNode[] {
  if (views.length > 0 && place.depth >= MAX_DEPTH) {
    build.run.notes.add(`Views that are more than ${MAX_DEPTH} levels deep are left out.`);
    return [];
  }
  const children: LayoutNode[] = [];
  for (const view of views) {
    if (build.viewCount >= MAX_VIEWS) {
      const limit = formatCount(MAX_VIEWS);
      build.run.notes.add(`The preview shows the first ${limit} views and leaves out the others.`);
      break;
    }
    build.viewCount++;
    children.push(buildView(build, view, place));
  }
  return children;
}

/** The layout with this file name, as the app gets it. */
function layoutNamed({ layouts, run }: Build, name: string): LayoutFile | null {
  const layout = layouts.find(name);
  if (layout?.note) run.notes.add(layout.note);
  return layout?.file ?? null;
}

// ---------------------------------------------------------------------------------------------
// Views

function buildView(build: Build, view: ViewNode, place: Place): LayoutNode {
  const extra = readExtraAttributes(view);
  const input = { view, attributes: extra.all, context: build.context };
  const node = buildByClass(build, { view, label: simpleClassName(view), extra, input }, place);
  noteHidden(build, node, place);
  return node;
}

/** The note only names views of the layout itself, because the others are not in its list. */
function noteHidden({ hiddenViews }: Build, { key, settings }: LayoutNode, place: Place): void {
  if (settings.visibility === "gone" && place.nesting === 0) hiddenViews.add(key);
}

function buildByClass(build: Build, subject: Subject, place: Place): LayoutNode {
  const { view, label } = subject;
  if (label === "include") return buildInclude(build, subject, place);
  const kind = findContainer(label);
  if (kind) return buildContainer(build, subject, kind, place);
  const list = buildList(build, subject, place);
  if (list) return list;
  const widget = widgetFor(view);
  return widget
    ? buildWidget(build, subject, widget, place)
    : buildContainer(build, subject, UNKNOWN_CONTAINER, place);
}

function buildWidget(build: Build, subject: Subject, widget: Widget, place: Place): LayoutNode {
  const { view, label, extra } = subject;
  const { context, resources, run } = build;
  return createNode({
    key: createKey(build, place.path, view.id),
    label,
    id: view.id,
    view,
    settings: readSettings(view, extra, resources),
    ...widgetContainer(widget, view, context),
    run,
  });
}

function buildContainer(
  build: Build,
  subject: Subject,
  kind: ContainerKind,
  place: Place,
): LayoutNode {
  const { view, label, extra, input } = subject;
  const { resources } = build;
  noteGuess(build, label, kind, view.children);
  const node = createViewNode(build, subject, place, kind);
  node.children = buildChildren(build, view.children, { ...place, depth: place.depth + 1 });

  if (label === "DrawerLayout") closeDrawers(build, node, place);
  if (label.endsWith("CardView")) styleCard(node, input, extra, resources);
  if (label === "TextInputLayout") styleTextInput(node, input, resources);
  if (label === "AppBarLayout") styleAppBar(node, chosenBackground(input) !== null, resources);
  if (label.endsWith("Toolbar")) styleToolbar(node, input, resources);
  return node;
}

/** The panels of a DrawerLayout stand at its sides, and nobody sees them when the screen opens. */
function closeDrawers(build: Build, { children }: LayoutNode, place: Place): void {
  for (const child of children) {
    const side = horizontalAlignment(child.settings.layoutGravity);
    if (side !== "start" && side !== "end") continue;
    child.settings.visibility = "gone";
    noteHidden(build, child, place);
  }
}

/** A node for a view that holds other ones. The background can ask for a size and a padding. */
function createViewNode(
  build: Build,
  { view, label, extra, input }: Subject,
  place: Place,
  { container, scroll }: Pick<ContainerKind, "container" | "scroll">,
): LayoutNode {
  const { resources, run } = build;
  const settings = readWithBackground(view, extra, chosenBackground(input), resources);
  return createNode({
    key: createKey(build, place.path, view.id),
    label,
    id: view.id,
    view,
    settings,
    container,
    scroll,
    draw: ({ width, height }) => drawChosenBackground(input, width, height, settings.elevation),
    run,
  });
}

function readWithBackground(
  view: ViewNode | null,
  extra: ExtraAttributes,
  background: Drawable | null,
  resources: ProjectResources,
): ViewSettings {
  if (!background) return readSettings(view, extra, resources);
  const padding = drawablePadding(background) ?? undefined;
  const settings = readSettings(view, extra, resources, padding);
  const { width, height } = drawableSize(background);
  settings.minWidth = Math.max(settings.minWidth, width);
  settings.minHeight = Math.max(settings.minHeight, height);
  return settings;
}

// ---------------------------------------------------------------------------------------------
// Views that show another layout

/** An `<include>`, which stands for the root of another layout. */
function buildInclude(build: Build, { view, extra }: Subject, place: Place): LayoutNode {
  const isTooDeep = place.nesting >= MAX_NESTED_LAYOUTS;
  const file = isTooDeep ? null : layoutNamed(build, `${view.id}.xml`);
  if (!file) {
    const attributes = Object.fromEntries(extra.all);
    return { ...buildPart(build, view.id, "FrameLayout", attributes, place.path), view };
  }
  const node = buildRoot(build, file, { ...place, nesting: place.nesting + 1 }, view.id);
  const own = readSettings(null, extra, build.resources);
  // Android only looks at the other attributes when the `<include>` has a width and a height.
  const hasSize = extra.all.has("android:layout_width") && extra.all.has("android:layout_height");
  if (hasSize) node.settings = placedBy(own, node.settings);
  node.settings.visibility = own.visibility;
  node.view = view;
  return node;
}

/** An `<include>` says where the layout stands and how large it is. The rest comes from its root. */
function placedBy(include: ViewSettings, root: ViewSettings): ViewSettings {
  const { width, height, margin, layoutGravity, weight } = include;
  const isPlace = ([name]: [string, string]) => /^\w+:layout_/.test(name);
  const attributes = new Map([
    ...[...root.attributes].filter((entry) => !isPlace(entry)),
    ...[...include.attributes].filter(isPlace),
  ]);
  return { ...root, width, height, margin, layoutGravity, weight, attributes };
}

/** A list or a pager for which the author made a layout. `null` for any other view. */
function buildList(build: Build, subject: Subject, place: Place): LayoutNode | null {
  const { view, label, input } = subject;
  if (place.nesting >= MAX_NESTED_LAYOUTS) return null;
  const items = listItemsOf(input);
  const layoutName = label.startsWith("ViewPager") ? `${view.customView}.xml` : items?.layout;
  const file = layoutNamed(build, layoutName ?? "");
  if (!file) return null;

  const arrangement = place.nesting === 0 ? build.arrangements.get(view.id) : undefined;
  const list: ListArrangement | null = items && { ...items, ...arrangement };
  if (list && arrangement?.columns) list.count = arrangement.columns * 2;

  const oldList = label === "RecyclerView" ? null : { fadingEdge: readFadingEdge(input) };
  const container = list ? createListLayout(list, oldList) : fillingLayout;
  const node = createViewNode(build, subject, place, { container, scroll: scrollOf(list) });
  if (list) node.drawLines = (drawn) => drawDividers(drawn, list);

  // The list decides how large an item is, and forgets what the root of the layout says.
  const itemSize = arrangement?.itemSize ?? { width: MATCH_PARENT, height: WRAP_CONTENT };
  const margin = { left: 0, top: 0, right: 0, bottom: 0 };
  node.children = Array.from({ length: list?.count ?? 1 }, (_, index) => {
    const item = buildRoot(build, file, {
      path: `${node.key}/${index + 1}/`,
      depth: place.depth + 1,
      nesting: place.nesting + 1,
    });
    Object.assign(item.settings, itemSize, { margin });
    return item;
  });
  return node;
}

const FADING_EDGE = 12;

/** The shadow at the ends of a list. Android only shows one when the author asked for it. */
function readFadingEdge(input: WidgetInput): number {
  if (!attribute(input, "android:requiresFadingEdge")?.includes("vertical")) return 0;
  return sizeAttribute(input, "android:fadingEdgeLength") ?? FADING_EDGE;
}

function scrollOf(list: ListArrangement | null): LayoutNode["scroll"] {
  if (!list) return "none";
  return list.isHorizontal ? "horizontal" : "vertical";
}

// ---------------------------------------------------------------------------------------------
// Notes

function noteGuess(
  { guessedClasses }: Build,
  label: string,
  { isGuess }: ContainerKind,
  views: readonly ViewNode[],
): void {
  if (isGuess && views.length > 0) guessedClasses.add(label);
}

function guessNote(className: string): string {
  return `The positions of the views inside ${className} are not exact.`;
}

function hiddenNote(names: string[]): string {
  const shown = names.slice(0, MAX_NAMES).join(", ");
  const more = names.length - MAX_NAMES;
  const list = more > 0 ? `${shown} and ${more} more` : shown;
  return `These views are hidden when the screen opens, so the preview leaves them out: ${list}.`;
}
