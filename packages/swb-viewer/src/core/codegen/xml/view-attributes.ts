/** The attributes that Sketchware Pro writes for a view, in the order in which it writes them. */
import { NO_COLOR } from "../../color";
import { viewClassName, ViewType } from "../../tables/view-types";
import type { ViewNode } from "../../types";
import { javaFloatText } from "../java-text";
import {
  colorOrResource,
  drawableName,
  gravityText,
  sizeText,
  textValue,
} from "./attribute-values";
import { simpleTagName, type XmlAttribute } from "./element";
import { mentionsAttribute, type TypedAttributes } from "./typed-attributes";

type Attribute = readonly [name: string, value: string];

/** The classes that can hold other views. */
const VIEW_GROUPS: ReadonlySet<string> = new Set([
  "LinearLayout",
  "RelativeLayout",
  "HorizontalScrollView",
  "ScrollView",
  "CalendarView",
  "SearchView",
  "GridView",
  "TabLayout",
  "ViewPager",
  "BottomNavigationView",
  "CardView",
  "CollapsingToolbarLayout",
  "TextInputLayout",
  "SwipeRefreshLayout",
  "RadioGroup",
  "RecyclerView",
]);
const LINEAR_LAYOUTS: ReadonlySet<string> = new Set(["LinearLayout", "RadioGroup"]);
const TEXT_VIEWS: ReadonlySet<string> = new Set([
  "TextView",
  "Button",
  "EditText",
  "CheckBox",
  "Switch",
  "RadioButton",
  "AutoCompleteTextView",
  "MultiAutoCompleteTextView",
  "MaterialButton",
]);
const IMAGE_VIEWS: ReadonlySet<string> = new Set(["ImageView", "CircleImageView"]);
const PROGRESS_VIEWS: ReadonlySet<string> = new Set(["SeekBar", "ProgressBar"]);

/** What a LinearLayout can be turned into that has no orientation. */
const HAS_NO_ORIENTATION =
  /^(?:BottomAppBar|NavigationView|Coordinator|Floating|Collaps|include)\w*$/;

/** Views that would keep the clicks on a list item for themselves if they could get the focus. */
const FOCUSABLE_TYPES: ReadonlySet<number> = new Set([
  ViewType.TextView,
  ViewType.EditText,
  ViewType.ImageView,
  ViewType.ProgressBar,
  ViewType.CheckBox,
  ViewType.Switch,
  ViewType.SeekBar,
  ViewType.CalendarView,
  ViewType.RadioButton,
  ViewType.SearchView,
  ViewType.AutoCompleteTextView,
  ViewType.MultiAutoCompleteTextView,
  ViewType.BottomNavigationView,
]);

/** What the attributes of a view depend on besides the view itself. */
export interface ViewSurroundings {
  /** Whether the layout is a custom view, for example the item of a list. */
  isCustomView: boolean;
  bannerAdUnitId: string;
}

/** Whether views can be inside of this one. */
export function canHoldViews(view: ViewNode): boolean {
  return VIEW_GROUPS.has(viewClassName(view.type));
}

/** The attributes that Sketchware Pro writes for a view, in its order. */
export function viewAttributes(
  view: ViewNode,
  tag: string,
  typed: TypedAttributes,
  { isCustomView, bannerAdUnitId }: ViewSurroundings,
): Attribute[] {
  const { attributes, add, addUnlessReplaced } = collectAttributes(typed);
  const simpleName = simpleTagName(tag);
  // Empty for a kind of view that Sketchware Pro does not know, for example one from a newer version.
  // Such a view only gets the attributes that all views have.
  const className = viewClassName(view.type);

  if (view.convert === "include") {
    add([["layout", `@layout/${view.id}`]]);
  } else {
    addUnlessReplaced([["android:id", `@+id/${view.id}`]]);
    if (isCustomView) add(focusAttributes(view));
    add([
      ["android:layout_width", sizeText(view.layout.width)],
      ["android:layout_height", sizeText(view.layout.height)],
    ]);
    add(marginAttributes(view));
    add(paddingAttributes(view));
    add(backgroundAttributes(view, simpleName));
    if (canHoldViews(view)) add(gravityAttributes(view));
  }

  if (LINEAR_LAYOUTS.has(className) && !HAS_NO_ORIENTATION.test(simpleName)) {
    add(linearLayoutAttributes(view));
  }
  if (TEXT_VIEWS.has(className)) {
    add(gravityAttributes(view));
    add(textAttributes(view));
    add(inputAttributes(view));
  }
  if (IMAGE_VIEWS.has(className)) {
    add(pictureAttributes(view, simpleName));
    // Sketchware Pro leaves out the scale type as soon as anything in the tag contains a dot.
    const hasDot = tag.includes(".") || attributes.some(([, value]) => value.includes("."));
    if (!hasDot) add(scaleTypeAttributes(view));
  }
  if (PROGRESS_VIEWS.has(className)) add(gravityAttributes(view));
  if (className === "WaveSideBar") addUnlessReplaced(sideBarAttributes(view));

  add(commonAttributes(view, bannerAdUnitId));
  if (view.convert !== "include") add(placeAttributes(view));
  return attributes;
}

/** The floating action button has fewer attributes than other views, in an order of its own. */
export function floatingButtonAttributes(
  view: ViewNode,
  typed: TypedAttributes,
  injections: readonly string[],
  bannerAdUnitId: string,
): XmlAttribute[] {
  const first = collectAttributes(typed);
  first.addUnlessReplaced([["android:id", `@+id/${view.id}`]]);
  first.add([
    ["android:layout_width", "wrap_content"],
    ["android:layout_height", "wrap_content"],
  ]);
  first.add(marginAttributes(view));
  first.add(layoutGravityAttributes(view));
  first.add(when(hasPicture(view), "app:srcCompat", drawableName(view.image.resName)));

  const last = collectAttributes(typed);
  last.add(commonAttributes(view, bannerAdUnitId));
  return [...first.attributes, ...injections, ...last.attributes];
}

/** Collects attributes and leaves out the ones that the author typed or replaced. */
function collectAttributes(typed: TypedAttributes) {
  const attributes: Attribute[] = [];

  const addUnlessReplaced = (wanted: Attribute[]) => {
    attributes.push(...wanted.filter(([name]) => !typed.replaced.has(name)));
  };
  const add = (wanted: Attribute[]) => {
    addUnlessReplaced(
      wanted.filter(([name]) => !typed.names.has(name.slice(name.indexOf(":") + 1))),
    );
  };
  return { attributes, add, addUnlessReplaced };
}

function when(isWritten: boolean, name: string, value: string | number): Attribute[] {
  return isWritten ? [[name, `${value}`]] : [];
}

function ifKnown(name: string, value: string | undefined): Attribute[] {
  return value === undefined ? [] : [[name, value]];
}

// ---------------------------------------------------------------------------------------------
// Every view

function focusAttributes({ type, inject }: ViewNode): Attribute[] {
  const isWritten = FOCUSABLE_TYPES.has(type) && !mentionsAttribute(inject, "focusable");
  return when(isWritten, "android:focusable", "false");
}

function marginAttributes({ layout }: ViewNode): Attribute[] {
  return sideAttributes(
    "android:layout_margin",
    layout.marginLeft,
    layout.marginTop,
    layout.marginRight,
    layout.marginBottom,
  );
}

function paddingAttributes({ type, layout }: ViewNode): Attribute[] {
  return sideAttributes(
    type === ViewType.CardView ? "app:contentPadding" : "android:padding",
    layout.paddingLeft,
    layout.paddingTop,
    layout.paddingRight,
    layout.paddingBottom,
  );
}

/** One attribute when all four sides are the same, else one for each side that has a size. */
function sideAttributes(
  name: string,
  left: number,
  top: number,
  right: number,
  bottom: number,
): Attribute[] {
  if (left > 0 && left === top && left === right && left === bottom) return [[name, `${left}dp`]];
  return [
    ...when(left > 0, `${name}Left`, `${left}dp`),
    ...when(top > 0, `${name}Top`, `${top}dp`),
    ...when(right > 0, `${name}Right`, `${right}dp`),
    ...when(bottom > 0, `${name}Bottom`, `${bottom}dp`),
  ];
}

function backgroundAttributes({ type, layout, inject }: ViewNode, simpleName: string): Attribute[] {
  const { backgroundColor, backgroundResColor, backgroundResource: picture } = layout;
  const isFree = !mentionsAttribute(inject, "background");

  if (picture !== null && picture.toUpperCase() !== "NONE") {
    const name = picture.endsWith(".9") ? picture.replaceAll(".9", "") : picture;
    return when(isFree, "android:background", `@drawable/${name}`);
  }
  if (backgroundColor === NO_COLOR) return [];
  if (backgroundColor === 0) return [transparentBackground(type, simpleName)];

  const color = colorOrResource(backgroundColor, backgroundResColor);
  if (simpleName === "BottomAppBar") return [["app:backgroundTint", color]];
  if (type === ViewType.CardView) return [["app:cardBackgroundColor", color]];
  if (simpleName === "MaterialButton") {
    return [["app:backgroundTint", backgroundResColor ?? color]];
  }
  if (simpleName === "CollapsingToolbarLayout") return [["app:contentScrim", color]];
  return when(isFree, "android:background", color);
}

function transparentBackground(type: number, simpleName: string): Attribute {
  const transparent = "@android:color/transparent";
  if (simpleName === "BottomAppBar") return ["android:backgroundTint", transparent];
  if (simpleName === "CollapsingToolbarLayout") return ["app:contentScrim", "?attr/colorPrimary"];
  if (type === ViewType.CardView) return ["app:cardBackgroundColor", transparent];
  return ["android:background", transparent];
}

function gravityAttributes({ layout }: ViewNode): Attribute[] {
  return when(layout.gravity !== 0, "android:gravity", gravityText(layout.gravity));
}

function layoutGravityAttributes({ layout }: ViewNode): Attribute[] {
  const { layoutGravity } = layout;
  return when(layoutGravity !== 0, "android:layout_gravity", gravityText(layoutGravity));
}

/** What the layout around the view asks for. */
function placeAttributes(view: ViewNode): Attribute[] {
  switch (view.parentType) {
    case ViewType.LinearLayout:
      return [
        ...layoutGravityAttributes(view),
        ...when(view.layout.weight > 0, "android:layout_weight", view.layout.weight),
      ];
    case ViewType.HorizontalScrollView:
    case ViewType.ScrollView:
      return layoutGravityAttributes(view);
    default:
      return [];
  }
}

function commonAttributes(view: ViewNode, bannerAdUnitId: string): Attribute[] {
  const { alpha, translationX, translationY, scaleX, scaleY } = view;
  const { rotate } = view.image;
  return [
    ...when(!view.enabled, "android:enabled", "false"),
    ...when(!view.clickable, "android:clickable", "false"),
    ...when(rotate !== 0, "android:rotation", rotate),
    ...when(Math.fround(alpha) !== 1, "android:alpha", javaFloatText(alpha)),
    ...when(translationX !== 0, "android:translationX", `${javaFloatText(translationX)}dp`),
    ...when(translationY !== 0, "android:translationY", `${javaFloatText(translationY)}dp`),
    ...when(Math.fround(scaleX) !== 1, "android:scaleX", javaFloatText(scaleX)),
    ...when(Math.fround(scaleY) !== 1, "android:scaleY", javaFloatText(scaleY)),
    ...attributesOfKind(view, bannerAdUnitId),
  ];
}

// ---------------------------------------------------------------------------------------------
// Some kinds of views

function linearLayoutAttributes({ layout }: ViewNode): Attribute[] {
  return [
    ...ifKnown("android:orientation", ["horizontal", "vertical"][layout.orientation]),
    ...when(layout.weightSum > 0, "android:weightSum", layout.weightSum),
  ];
}

function textAttributes({ text, inject }: ViewNode): Attribute[] {
  const hasColor = text.textColor !== NO_COLOR && !mentionsAttribute(inject, "textColor");
  return [
    ...when(text.text !== "", "android:text", textValue(text.text)),
    ...when(text.textSize > 0, "android:textSize", `${text.textSize}sp`),
    ...ifKnown("android:textStyle", TEXT_STYLES[text.textType]),
    ...when(hasColor, "android:textColor", colorOrResource(text.textColor, text.resTextColor)),
  ];
}

const TEXT_STYLES = [undefined, "bold", "italic", "bold|italic"];

/** The attributes of a field that people can type in, and the lines of a text. */
function inputAttributes({ type, text, inject }: ViewNode): Attribute[] {
  const lines = [
    ...when(text.singleLine, "android:singleLine", "true"),
    ...when(text.line > 0, "android:lines", text.line),
  ];
  if (type === ViewType.TextView) return lines;
  if (
    type !== ViewType.EditText &&
    type !== ViewType.AutoCompleteTextView &&
    type !== ViewType.MultiAutoCompleteTextView
  ) {
    return [];
  }

  const hasHintColor = text.hintColor !== NO_COLOR && !mentionsAttribute(inject, "textColorHint");
  const hintColor = colorOrResource(text.hintColor, text.resHintColor);
  return [
    ...when(text.hint !== "", "android:hint", textValue(text.hint)),
    ...when(hasHintColor, "android:textColorHint", hintColor),
    ...lines,
    ...when(text.inputType !== 1, "android:inputType", INPUT_TYPES.get(text.inputType) ?? ""),
    ...ifKnown("android:imeOptions", IME_OPTIONS[text.imeOption]),
  ];
}

const INPUT_TYPES: ReadonlyMap<number, string> = new Map([
  [3, "phone"],
  [129, "textPassword"],
  [4098, "numberSigned"],
  [8194, "numberDecimal"],
  [12290, "numberSigned|numberDecimal"],
]);

const IME_OPTIONS = [
  undefined,
  "actionNone",
  "actionGo",
  "actionSearch",
  "actionSend",
  "actionNext",
  "actionDone",
];

function hasPicture({ image }: ViewNode): boolean {
  return image.resName !== "" && image.resName !== "NONE";
}

function pictureAttributes(view: ViewNode, simpleName: string): Attribute[] {
  const name = simpleName === "FloatingActionButton" ? "app:srcCompat" : "android:src";
  return when(hasPicture(view), name, drawableName(view.image.resName));
}

function scaleTypeAttributes({ image }: ViewNode): Attribute[] {
  return ifKnown("android:scaleType", SCALE_TYPES.get(image.scaleType));
}

const SCALE_TYPES: ReadonlyMap<string, string> = new Map([
  ["CENTER", "center"],
  ["CENTER_CROP", "centerCrop"],
  ["CENTER_INSIDE", "centerInside"],
  ["FIT_CENTER", "fitCenter"],
  ["FIT_END", "fitEnd"],
  ["FIT_START", "fitStart"],
  ["FIT_XY", "fitXY"],
]);

function sideBarAttributes({ text }: ViewNode): Attribute[] {
  const color = colorOrResource(text.textColor, text.resTextColor);
  return [
    ...when(text.textSize > 0, "app:sidebar_text_size", `${text.textSize}sp`),
    ...when(text.textColor !== 0, "app:sidebar_text_color", color),
  ];
}

function attributesOfKind(view: ViewNode, bannerAdUnitId: string): Attribute[] {
  switch (view.type) {
    case ViewType.CheckBox:
    case ViewType.Switch:
    case ViewType.RadioButton:
      return when(view.checked, "android:checked", "true");
    case ViewType.SeekBar:
      return progressAttributes(view);
    case ViewType.ProgressBar:
      return [
        ...progressAttributes(view),
        ...when(view.indeterminate !== "", "android:indeterminate", view.indeterminate),
        ...when(view.progressStyle !== "", "style", view.progressStyle),
      ];
    case ViewType.CalendarView:
      return when(view.firstDayOfWeek !== 1, "android:firstDayOfWeek", view.firstDayOfWeek);
    case ViewType.Spinner:
      return ifKnown("android:spinnerMode", ["dialog", "dropdown"][view.spinnerMode]);
    case ViewType.ListView:
      return listAttributes(view);
    case ViewType.AdView:
      return [
        ["app:adSize", view.adSize || "SMART_BANNER"],
        ["app:adUnitId", bannerAdUnitId],
      ];
    default:
      return [];
  }
}

function progressAttributes({ progress, max }: ViewNode): Attribute[] {
  return [
    ...when(progress > 0, "android:progress", progress),
    ...when(max !== 100, "android:max", max),
  ];
}

function listAttributes({ dividerHeight, choiceMode }: ViewNode): Attribute[] {
  const modes = ["none", "singleChoice", "multipleChoice"];
  return [
    ...when(dividerHeight !== 1, "android:dividerHeight", `${dividerHeight}dp`),
    ...when(dividerHeight === 0, "android:divider", "@null"),
    ...ifKnown("android:choiceMode", modes[choiceMode]),
  ];
}
