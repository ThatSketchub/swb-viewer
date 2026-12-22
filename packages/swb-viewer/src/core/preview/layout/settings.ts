/**
 * What the app's layout file says about a view, in numbers: the settings of the view together with
 * the attributes that the author typed. When both say something, the author's attribute wins.
 */
import { ViewType } from "../../tables/view-types";
import type { ViewLayout, ViewNode } from "../../types";
import type { ExtraAttributes } from "../resources/attributes";
import { clamp, parseNumber } from "../resources/numbers";
import type { ProjectResources } from "../resources/resources";
import type { Attributes, Insets } from "../widget";
import { parseGravity } from "./gravity";

/** The size of a view that fills the one around it. */
export const MATCH_PARENT = -1;
/** The size of a view that is as large as its content. */
export const WRAP_CONTENT = -2;

/** Android itself cannot show a view that is larger than this. */
const MAX_SIZE = 20_000;
const MAX_WEIGHT = 1_000_000;

/** What decides the size, the place and the look of one view. */
export interface ViewSettings {
  /** In dp, or `MATCH_PARENT` or `WRAP_CONTENT`. */
  width: number;
  height: number;
  minWidth: number;
  minHeight: number;
  /** `Infinity` when there is no limit. */
  maxWidth: number;
  maxHeight: number;
  margin: Insets;
  padding: Insets;
  /** Where the content stands inside the view. 0 means that nothing was said. */
  gravity: number;
  /** Where the view stands inside its parent. 0 means that nothing was said. */
  layoutGravity: number;
  weight: number;
  weightSum: number;
  /** `null` when nothing was said. */
  orientation: "horizontal" | "vertical" | null;
  visibility: "visible" | "invisible" | "gone";
  elevation: number;
  look: Look;
  attributes: Attributes;
}

/** How a finished view is moved, turned and faded. */
export interface Look {
  opacity: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  translationX: number;
  translationY: number;
}

const NO_PADDING: Insets = { left: 0, top: 0, right: 0, bottom: 0 };

/**
 * `view` is `null` for the root and for the bars, which only have attributes. `backgroundPadding`
 * is the space that the background asks for. It counts where nobody set a padding.
 */
export function readSettings(
  view: ViewNode | null,
  extra: ExtraAttributes,
  resources: ProjectResources,
  backgroundPadding: Insets = NO_PADDING,
): ViewSettings {
  const layout: Partial<ViewLayout> = view?.layout ?? {};
  const get = (name: string) => extra.all.get(`android:${name}`);
  const setting = (name: string, value: number | undefined) =>
    value === undefined || extra.hides(`android:${name}`) ? null : value;
  const number = (name: string, own: number | undefined, fallback: number) =>
    clamp(parseNumber(get(name)) ?? setting(name, own) ?? fallback, -1e6, 1e6, fallback);
  const size = (name: string, own?: number) =>
    clamp(resources.dimension(get(name)) ?? setting(name, own) ?? 0, -MAX_SIZE, MAX_SIZE, 0);
  const maximum = (name: string) => {
    const value = resources.dimension(get(name));
    return value !== null && value >= 0 ? value : Infinity;
  };
  const gravity = (name: string, own: number | undefined) =>
    parseGravity(get(name) ?? "") || clamp(setting(name, own) ?? 0, 0, 0xffffff, 0);

  // The app only gets these two for the parents that know them.
  const isInLinearLayout = view?.parentType === ViewType.LinearLayout;
  const hasLayoutGravity =
    isInLinearLayout ||
    view?.parentType === ViewType.ScrollView ||
    view?.parentType === ViewType.HorizontalScrollView;

  return {
    width: readSize(get("layout_width"), setting("layout_width", layout.width), resources),
    height: readSize(get("layout_height"), setting("layout_height", layout.height), resources),
    minWidth: Math.max(0, size("minWidth")),
    minHeight: Math.max(0, size("minHeight")),
    maxWidth: maximum("maxWidth"),
    maxHeight: maximum("maxHeight"),
    margin: readMargin(layout, extra, resources),
    padding: readPadding("android:padding", layout, extra, resources, backgroundPadding),
    gravity: gravity("gravity", layout.gravity),
    layoutGravity: gravity("layout_gravity", hasLayoutGravity ? layout.layoutGravity : undefined),
    weight: clamp(
      number("layout_weight", isInLinearLayout ? layout.weight : undefined, 0),
      0,
      MAX_WEIGHT,
    ),
    weightSum: clamp(number("weightSum", layout.weightSum, 0), 0, MAX_WEIGHT),
    orientation: readOrientation(get("orientation"), setting("orientation", layout.orientation)),
    visibility: readVisibility(get("visibility")),
    elevation: Math.max(0, size("elevation") + size("translationZ")),
    look: {
      opacity: clamp(number("alpha", view?.alpha, 1), 0, 1, 1),
      rotation: number("rotation", view?.image.rotate, 0) % 360,
      scaleX: number("scaleX", view?.scaleX, 1),
      scaleY: number("scaleY", view?.scaleY, 1),
      translationX: size("translationX", view?.translationX),
      translationY: size("translationY", view?.translationY),
    },
    attributes: extra.all,
  };
}

function readSize(
  written: string | undefined,
  own: number | null,
  resources: ProjectResources,
): number {
  if (written === "match_parent" || written === "fill_parent") return MATCH_PARENT;
  if (written === "wrap_content") return WRAP_CONTENT;
  const value = resources.dimension(written) ?? own;
  if (value === null || !(value >= 0)) {
    return value === MATCH_PARENT ? MATCH_PARENT : WRAP_CONTENT;
  }
  return Math.min(value, MAX_SIZE);
}

function readOrientation(
  written: string | undefined,
  own: number | null,
): ViewSettings["orientation"] {
  if (written === "vertical" || written === "horizontal") return written;
  if (own === 0) return "horizontal";
  return own === 1 ? "vertical" : null;
}

function readVisibility(written: string | undefined): ViewSettings["visibility"] {
  return written === "gone" || written === "invisible" ? written : "visible";
}

/** The sides of a margin or padding, for a prefix such as `android:layout_margin`. */
function readSides(prefix: string, extra: ExtraAttributes, resources: ProjectResources) {
  const read = (side: string) => resources.dimension(extra.all.get(prefix + side));
  const horizontal = positive(read("Horizontal"));
  const vertical = positive(read("Vertical"));
  return {
    all: positive(read("")),
    start: read("Start"),
    end: read("End"),
    left: horizontal ?? read("Left"),
    right: horizontal ?? read("Right"),
    top: vertical ?? read("Top"),
    bottom: vertical ?? read("Bottom"),
  };
}

function positive(value: number | null): number | null {
  return value !== null && value >= 0 ? value : null;
}

/**
 * The generated code writes one attribute when all four sides are the same, and one for every side
 * otherwise. It leaves out everything below zero.
 */
function ownSides(
  prefix: string,
  [left = 0, top = 0, right = 0, bottom = 0]: readonly (number | undefined)[],
  extra: ExtraAttributes,
) {
  const isEqual = left === top && left === right && left === bottom && left > 0;
  const side = (name: string, value: number) =>
    !isEqual && value > 0 && !extra.hides(prefix + name) ? value : null;
  return {
    all: isEqual && !extra.hides(prefix) ? left : null,
    left: side("Left", left),
    top: side("Top", top),
    right: side("Right", right),
    bottom: side("Bottom", bottom),
  };
}

function readMargin(
  layout: Partial<ViewLayout>,
  extra: ExtraAttributes,
  resources: ProjectResources,
): Insets {
  const prefix = "android:layout_margin";
  const { marginLeft, marginTop, marginRight, marginBottom } = layout;
  const own = ownSides(prefix, [marginLeft, marginTop, marginRight, marginBottom], extra);
  const written = readSides(prefix, extra, resources);
  // One margin for all sides wins over the ones for a single side.
  const all = written.all ?? own.all;
  return cleanSides({
    left: all ?? written.start ?? written.left ?? own.left,
    top: all ?? written.top ?? own.top,
    right: all ?? written.end ?? written.right ?? own.right,
    bottom: all ?? written.bottom ?? own.bottom,
  });
}

/** `prefix` is another one for a card, which has a padding of its own for its content. */
export function readPadding(
  prefix: string,
  layout: Partial<ViewLayout>,
  extra: ExtraAttributes,
  resources: ProjectResources,
  fallback: Insets = NO_PADDING,
): Insets {
  const { paddingLeft, paddingTop, paddingRight, paddingBottom } = layout;
  const own = ownSides(prefix, [paddingLeft, paddingTop, paddingRight, paddingBottom], extra);
  const written = readSides(prefix, extra, resources);
  const all = written.all ?? own.all;
  const isCard = prefix === CARD_PADDING;
  // One padding for all sides wins over the ones for a single side, but not in a card.
  const pick = (side: number | null, ownSide: number | null) =>
    isCard ? (side ?? ownSide ?? all) : (all ?? side ?? ownSide);
  return cleanSides({
    left: written.start ?? pick(written.left, own.left) ?? fallback.left,
    top: pick(written.top, own.top) ?? fallback.top,
    right: written.end ?? pick(written.right, own.right) ?? fallback.right,
    bottom: pick(written.bottom, own.bottom) ?? fallback.bottom,
  });
}

/** The attribute for the space inside a card. */
export const CARD_PADDING = "app:contentPadding";

function cleanSides(sides: { [Side in keyof Insets]: number | null }): Insets {
  const clean = (value: number | null) => clamp(value ?? 0, -MAX_SIZE, MAX_SIZE, 0);
  return {
    left: clean(sides.left),
    top: clean(sides.top),
    right: clean(sides.right),
    bottom: clean(sides.bottom),
  };
}
