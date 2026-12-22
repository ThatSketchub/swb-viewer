/** Finds out what the text of a view looks like, from its properties and its extra attributes. */
import { NO_COLOR } from "../../color";
import { ViewType } from "../../tables/view-types";
import type { FontWeight, TextStyle } from "../../text/measure";
import type { ViewNode } from "../../types";
import type { CssColor } from "../types";
import type { WidgetInput } from "../widget";
import {
  attribute,
  colorAttribute,
  flagAttribute,
  lengthAttribute,
  numberAttribute,
  sizeAttribute,
} from "./attributes";
import { savedColor } from "./background";
import { placementOf, type Placement } from "./box";
import { textAppearanceOf, type TextAppearance } from "./text-appearance";
import { fontFamilyOf, fontOf, MONOSPACE_FONT, type TextFont } from "./text-font";

/** What a widget uses when the author did not say anything else. */
export interface TextDefaults {
  text?: string;
  size: number;
  color: CssColor;
  hintColor?: CssColor;
  weight?: FontWeight;
  isCapitals?: boolean;
  /** As a part of the text size. */
  letterSpacing?: number;
  placement: Placement;
  isSingleLine?: boolean;
  /** Whether people can type in it. Then a long text does not end with `…`. */
  isEditable?: boolean;
  /** Whether the lines get equally long. Else each line gets all that fits. */
  isBalanced?: boolean;
  hasFontPadding?: boolean;
}

/** Everything that decides how a text looks and how much room it takes. */
export interface TextLook {
  /** The text or the hint, with capitals and hidden letters already applied. */
  text: string;
  /** A hint that the text covers. The view still keeps room for it. */
  coveredHint: string;
  style: TextStyle;
  font: TextFont;
  color: CssColor;
  /** In dp. */
  letterSpacing: number;
  placement: Placement;
  /** Whether a long text goes on in the next line. */
  wraps: boolean;
  /** Whether a text that does not fit ends with `…`. */
  hasEllipsis: boolean;
  isEditable: boolean;
  /** Whether the lines get equally long. */
  isBalanced: boolean;
  minLines: number;
  maxLines: number;
  hasFontPadding: boolean;
  /** Extra room between the lines: `extra` in dp, and `factor` as a part of the line height. */
  lineSpacing: { extra: number; factor: number };
}

/** The XML of the app only has the settings of a text for these types. */
const TEXT_TYPES: ReadonlySet<number> = new Set([
  ViewType.TextView,
  ViewType.Button,
  ViewType.EditText,
  ViewType.CheckBox,
  ViewType.Switch,
  ViewType.RadioButton,
  ViewType.AutoCompleteTextView,
  ViewType.MultiAutoCompleteTextView,
  ViewType.MaterialButton,
]);

const HINT_TYPES: ReadonlySet<number> = new Set([
  ViewType.EditText,
  ViewType.AutoCompleteTextView,
  ViewType.MultiAutoCompleteTextView,
]);

const LARGEST_TEXT = 1_000;
/** A text without a limit for its lines still ends here. */
export const MOST_LINES = 1_000;
const PASSWORD_DOT = "•";
const LONGEST_PASSWORD = 200;

/** Reads how the text of a view looks. `defaults` count where the author did not say anything. */
export function textLookOf(input: WidgetInput, defaults: TextDefaults): TextLook {
  const appearance = textAppearanceOf(input);
  const hint = hintOf(input);
  const ownText = shownText(input, defaults, appearance);
  const isHint = ownText === "";
  const font = usesPasswordFont(input, defaults) ? MONOSPACE_FONT : fontOf(input);
  const style = { ...textStyle(input, defaults, appearance), family: font.family };
  const letterSpacing =
    numberAttribute(input, "android:letterSpacing") ??
    appearance?.letterSpacing ??
    defaults.letterSpacing ??
    0;
  const lines = lineRules(input, defaults);
  return {
    text: isHint ? hint : ownText,
    coveredHint: isHint ? "" : hint,
    style,
    font,
    color: isHint ? hintColor(input, defaults) : textColor(input, defaults),
    letterSpacing: Math.max(-1, Math.min(10, letterSpacing)) * style.size,
    placement: placementOf(input, defaults.placement),
    ...lines,
    isEditable: defaults.isEditable ?? false,
    isBalanced: defaults.isBalanced ?? false,
    // Android shows every line of a hint, however many the text may have.
    maxLines: isHint && !lines.hasEllipsis ? MOST_LINES : lines.maxLines,
    hasFontPadding:
      flagAttribute(input, "android:includeFontPadding") ?? defaults.hasFontPadding ?? true,
  };
}

function savesText(view: ViewNode): boolean {
  return TEXT_TYPES.has(view.type);
}

function shownText(
  input: WidgetInput,
  defaults: TextDefaults,
  appearance: TextAppearance | null,
): string {
  const { view, context } = input;
  const saved = savesText(view) ? view.text.text : "";
  const text = context.text(attribute(input, "android:text") ?? saved) || (defaults.text ?? "");
  if (defaults.isEditable && isPassword(input)) {
    return PASSWORD_DOT.repeat(Math.min(text.length, LONGEST_PASSWORD));
  }
  const isCapitals =
    flagAttribute(input, "android:textAllCaps") ??
    appearance?.isCapitals ??
    defaults.isCapitals ??
    false;
  return isCapitals ? text.toUpperCase() : text;
}

function hintOf(input: WidgetInput): string {
  const { view, context } = input;
  const saved = HINT_TYPES.has(view.type) ? view.text.hint : "";
  return context.text(attribute(input, "android:hint") ?? saved);
}

function textStyle(
  input: WidgetInput,
  defaults: TextDefaults,
  appearance: TextAppearance | null,
): TextStyle {
  const { text } = input.view;
  const savedSize = savesText(input.view) && text.textSize > 0 ? text.textSize : null;
  const size =
    sizeAttribute(input, "android:textSize") ?? savedSize ?? appearance?.size ?? defaults.size;

  const typed = attribute(input, "android:textStyle");
  const savedStyle = savesText(input.view) ? text.textType : 0;
  const isBold = typed === null ? (savedStyle & 1) !== 0 : typed.includes("bold");
  const isItalic = typed === null ? (savedStyle & 2) !== 0 : typed.includes("italic");
  const weight = familyWeight(input) ?? appearance?.weight ?? defaults.weight ?? 400;
  return {
    size: Math.min(LARGEST_TEXT, size),
    weight: isBold ? 700 : weight,
    italic: isItalic,
  };
}

const FAMILY_WEIGHTS: ReadonlyMap<string, FontWeight> = new Map([
  ["sans-serif", 400],
  ["sans-serif-medium", 500],
  ["sans-serif-bold", 700],
  ["sans-serif-black", 700],
]);

/** The weight in the name of one of Android's own families. */
function familyWeight(input: WidgetInput): FontWeight | undefined {
  return FAMILY_WEIGHTS.get(fontFamilyOf(input));
}

function textColor(input: WidgetInput, defaults: TextDefaults): CssColor {
  const { view, context } = input;
  const typed = colorAttribute(input, "android:textColor");
  if (typed) return typed;
  const { textColor, resTextColor } = view.text;
  if (!savesText(view) || textColor === NO_COLOR) return defaults.color;
  return (resTextColor && context.color(resTextColor)) || savedColor(textColor);
}

function hintColor(input: WidgetInput, defaults: TextDefaults): CssColor {
  const { view, context } = input;
  const typed = colorAttribute(input, "android:textColorHint");
  if (typed) return typed;
  const { hintColor, resHintColor } = view.text;
  if (!HINT_TYPES.has(view.type) || hintColor === NO_COLOR) {
    return defaults.hintColor ?? defaults.color;
  }
  return (resHintColor && context.color(resHintColor)) || savedColor(hintColor);
}

type LineRules = Pick<TextLook, "wraps" | "hasEllipsis" | "minLines" | "maxLines" | "lineSpacing">;

function lineRules(input: WidgetInput, defaults: TextDefaults): LineRules {
  const { view } = input;
  const savesLines = view.type === ViewType.TextView || HINT_TYPES.has(view.type);
  const isSingleLine =
    flagAttribute(input, "android:singleLine") ??
    ((savesLines && view.text.singleLine) ||
      (defaults.isEditable && hasOneLineInput(input)) ||
      (defaults.isSingleLine ?? false));

  const savedLines = savesLines && view.text.line > 0 ? view.text.line : null;
  const lines = numberAttribute(input, "android:lines") ?? savedLines;
  const minLines = isSingleLine ? 1 : (lines ?? numberAttribute(input, "android:minLines") ?? 1);
  const maxLines = isSingleLine
    ? 1
    : (lines ?? numberAttribute(input, "android:maxLines") ?? MOST_LINES);

  const ellipsis = attribute(input, "android:ellipsize");
  const isCutOff = ellipsis === "none" || ellipsis === "marquee";
  const extra = lengthAttribute(input, "android:lineSpacingExtra") ?? 0;
  const factor = numberAttribute(input, "android:lineSpacingMultiplier") ?? 1;
  return {
    wraps: !isSingleLine && flagAttribute(input, "android:scrollHorizontally") !== true,
    hasEllipsis: !defaults.isEditable && !isCutOff && (isSingleLine || ellipsis !== null),
    minLines: Math.max(1, Math.min(MOST_LINES, Math.round(minLines))),
    maxLines: Math.max(1, Math.min(MOST_LINES, Math.round(maxLines))),
    lineSpacing: { extra, factor: Math.max(0, Math.min(10, factor)) },
  };
}

/** The numbers of `android:inputType`: its lowest four bits are the kind of input. */
const TEXT_INPUT = 1;
const MULTI_LINE = 0x20000;
const PASSWORD_INPUTS: ReadonlySet<number> = new Set([0x81, 0xe1, 0x12]);
const PASSWORD_NAMES: ReadonlySet<string> = new Set([
  "textPassword",
  "textWebPassword",
  "numberPassword",
]);
const VARIATION_BITS = 0xfff;

/** A field for numbers, phone numbers or passwords only has one line. */
function hasOneLineInput(input: WidgetInput): boolean {
  const typed = attribute(input, "android:inputType");
  if (typed) return !typed.includes("MultiLine");
  const { inputType } = input.view.text;
  // The app leaves out the standard type, and a field without a type can have many lines.
  return inputType !== TEXT_INPUT && inputType !== 0 && (inputType & MULTI_LINE) === 0;
}

/** Android writes passwords and their hints like this. AppCompat goes back to the font of the view. */
function usesPasswordFont(input: WidgetInput, { isEditable = false }: TextDefaults): boolean {
  return isEditable && isPassword(input) && !input.context.resources.theme.usesAppCompat;
}

function isPassword(input: WidgetInput): boolean {
  if (flagAttribute(input, "android:password")) return true;
  const typed = attribute(input, "android:inputType");
  if (typed) return typed.split("|").some((name) => PASSWORD_NAMES.has(name.trim()));
  return PASSWORD_INPUTS.has(input.view.text.inputType & VARIATION_BITS);
}
