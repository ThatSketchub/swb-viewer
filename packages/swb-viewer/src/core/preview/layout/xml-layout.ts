/** Reads a finished layout file, as it goes into the app, into the views that the engine works with. */
import { NO_COLOR } from "../../color";
import { viewClassName, ViewType } from "../../tables/view-types";
import type { LayoutFile, ViewNode } from "../../types";
import { childElements, type XmlElement } from "../resources/xml";
import { idOf } from "./anchors";

const TYPES: ReadonlyMap<string, number> = new Map(Object.entries(ViewType));

/** What the project knows about the views in a layout file. */
export interface SavedViews {
  /** The views that Sketchware saved for the layout, by their id. */
  views: ReadonlyMap<string, ViewNode>;
  /** The elements that these views have in the XML before the author changes it, by their id. */
  elements: ReadonlyMap<string, XmlElement>;
}

/** `root` is the outermost element of the file. */
export function layoutFromXml(name: string, root: XmlElement, saved: SavedViews): LayoutFile {
  const all: ViewNode[] = [];
  const readChildren = (element: XmlElement, parent: ViewNode | null): ViewNode[] =>
    childElements(element).map((child, index) => {
      const view = readView(child, parent, index, saved);
      all.push(view);
      view.children = readChildren(child, view);
      return view;
    });
  return {
    name,
    root: { className: root.name, attributes: Object.fromEntries(root.attributes) },
    views: readChildren(root, null),
    all,
    fab: null,
  };
}

/** An `<include>` has no id of its own in Sketchware. The name of the layout takes its place. */
export function idOfElement({ name, attributes }: XmlElement): string {
  return name === "include"
    ? nameOfLayout(attributes.get("layout"))
    : idOf(attributes.get("android:id") ?? "");
}

/** The name in `@layout/name`. */
function nameOfLayout(value = ""): string {
  return value.replace(/^@layout\//, "");
}

function readView(
  element: XmlElement,
  parent: ViewNode | null,
  index: number,
  { views, elements }: SavedViews,
): ViewNode {
  const { name, attributes } = element;
  const id = idOfElement(element);
  const design = views.get(id);
  const place = { parent: parent?.id ?? "root", parentType: parent?.type ?? 0, index };
  if (design && isSameElement(element, elements.get(id))) return { ...design, ...place };

  // Everything about the view stands in its attributes, so its own settings say nothing.
  const type = design?.type ?? TYPES.get(name.slice(name.lastIndexOf(".") + 1)) ?? 0;
  return {
    ...NO_SETTINGS,
    ...place,
    id,
    type,
    className: viewClassName(type),
    convert: name,
    customView: nameOfLayout(attributes.get("tools:listitem")) || (design?.customView ?? ""),
    parentAttributes: Object.fromEntries(attributes),
    children: [],
  };
}

function isSameElement(element: XmlElement, other: XmlElement | undefined): boolean {
  return (
    other?.name === element.name &&
    other.attributes.size === element.attributes.size &&
    [...element.attributes].every(([name, value]) => other.attributes.get(name) === value)
  );
}

/** A view of which nothing is saved. */
const NO_SETTINGS = {
  layout: {
    width: -2,
    height: -2,
    orientation: -1,
    gravity: 0,
    layoutGravity: 0,
    marginLeft: 0,
    marginTop: 0,
    marginRight: 0,
    marginBottom: 0,
    paddingLeft: 0,
    paddingTop: 0,
    paddingRight: 0,
    paddingBottom: 0,
    weight: 0,
    weightSum: 0,
    backgroundColor: NO_COLOR,
    borderColor: NO_COLOR,
    backgroundResource: null,
    backgroundResColor: null,
  },
  text: {
    text: "",
    textSize: 0,
    textColor: NO_COLOR,
    resTextColor: null,
    textType: 0,
    textFont: "",
    hint: "",
    hintColor: NO_COLOR,
    resHintColor: null,
    singleLine: false,
    line: 0,
    inputType: 1,
    imeOption: 0,
  },
  image: { resName: "", scaleType: "", rotate: 0 },
  alpha: 1,
  translationX: 0,
  translationY: 0,
  scaleX: 1,
  scaleY: 1,
  enabled: true,
  clickable: true,
  checked: false,
  spinnerMode: 1,
  dividerHeight: 1,
  choiceMode: 0,
  progress: 0,
  max: 100,
  progressStyle: "",
  indeterminate: "",
  firstDayOfWeek: 1,
  adSize: "",
  adUnitId: "",
  inject: "",
} satisfies Partial<ViewNode>;
