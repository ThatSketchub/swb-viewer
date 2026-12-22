/** Views that only show a text, and fields to type in. */
import type { SwbProject, ViewNode } from "../../types";
import { readExtraAttributes } from "../resources/attributes";
import type { CssColor, Shape } from "../types";
import type { Insets, Size, WidgetInput } from "../widget";
import { colorAttribute } from "./attributes";
import { chosenBackground, drawChosenBackground } from "./background";
import { CENTER_LEFT, evenPadding, NO_SIZE, paddingOf, TOP_LEFT } from "./box";
import { simpleClassName } from "./class-name";
import { rectangle } from "./shapes";
import { sideIconsOf } from "./side-icons";
import { fadeWhenDisabled } from "./states";
import { textLookOf, type TextDefaults } from "./text-look";
import { textWidget, type TextParts } from "./text-widget";
import { themeOf } from "./theme";

const TEXT_SIZE = 14;
const FIELD_TEXT_SIZE = 18;

/** A plain text. `text` is what it shows when the author wrote nothing. */
function plainText(input: WidgetInput, text?: string): TextParts {
  const defaults: TextDefaults = {
    text,
    size: TEXT_SIZE,
    color: themeOf(input.context).color("textColorTertiary"),
    placement: TOP_LEFT,
    isBalanced: true,
  };
  return {
    look: textLookOf(input, defaults),
    padding: paddingOf(input),
    icons: sideIconsOf(input),
    decoration: (width, height) => drawChosenBackground(input, width, height),
  };
}

/** A plain text. */
export const textView = textWidget((input) => plainText(input));

/** Clocks show the time. Ten past ten is what clocks in pictures usually show. */
export const textClock = textWidget((input) => plainText(input, "10:10 AM"));

/** A stopwatch that has not started. */
export const chronometer = textWidget((input) => plainText(input, "00:00"));

/** A field to type in, with its text or its hint. */
export const editText = textWidget((input) => {
  const theme = themeOf(input.context);
  const frame = frameOf(input);
  const defaults: TextDefaults = {
    size: FIELD_TEXT_SIZE,
    color: theme.color("textColorPrimary"),
    hintColor: theme.color("textColorHint"),
    placement: CENTER_LEFT,
    isEditable: true,
  };
  return {
    look: textLookOf(input, defaults),
    padding: paddingOf(input, FRAME_PADDING[frame]),
    icons: sideIconsOf(input),
    minimum: frame === "underline" ? SMALLEST_UNDERLINE : NO_SIZE,
    decoration: (width, height) =>
      frame === "underline"
        ? [underline(width, height, underlineColor(input))]
        : drawChosenBackground(input, width, height),
  };
});

/** What stands around a text field, and who draws it. */
type FieldFrame =
  /** The line that Android draws below a field. */
  | "underline"
  /** A background from the author, or none at all. */
  | "own"
  /** The view around the field draws a box, and the field keeps room for it. */
  | "outlined"
  | "outlinedDense"
  | "filled";

/** The line below a field is a picture, and no view is smaller than the picture behind it. */
const SMALLEST_UNDERLINE: Size = { width: 20.67, height: 28 };

const FRAME_PADDING: Partial<Record<FieldFrame, Insets>> = {
  underline: { left: 4, top: 10, right: 4, bottom: 11 },
  outlined: evenPadding(16, 17),
  outlinedDense: evenPadding(16, 13),
  filled: { left: 16, top: 24, right: 16, bottom: 10 },
};

function frameOf(input: WidgetInput): FieldFrame {
  if (chosenBackground(input)) return "own";
  const parent = parentOf(input);
  if (!parent || simpleClassName(parent) !== "TextInputLayout") return "underline";

  const style = readExtraAttributes(parent).all.get("style") ?? "";
  if (style.includes("OutlinedBox")) return style.includes("Dense") ? "outlinedDense" : "outlined";
  if (style.includes("FilledBox")) return "filled";
  const { design } = themeOf(input.context);
  if (design === "classic") return "underline";
  return design === "material2" ? "filled" : "outlined";
}

const parentsOfProject = new WeakMap<SwbProject, Map<ViewNode, ViewNode>>();

function parentOf({ view, context: { project } }: WidgetInput): ViewNode | null {
  let parents = parentsOfProject.get(project);
  if (!parents) {
    parents = new Map();
    for (const layout of Object.values(project.layouts)) {
      for (const parent of layout.all) {
        for (const child of parent.children) parents.set(child, parent);
      }
    }
    parentsOfProject.set(project, parents);
  }
  return parents.get(view) ?? null;
}

function underlineColor(input: WidgetInput): CssColor {
  const tint = colorAttribute(input, "android:backgroundTint", "app:backgroundTint");
  return fadeWhenDisabled(input, tint ?? themeOf(input.context).color("colorControlNormal"));
}

/** The line stands a little above the lower edge and does not reach the sides. */
function underline(width: number, height: number, color: CssColor): Shape {
  const line = { x: 4, y: height - 9, width: Math.max(0, width - 8), height: 1 };
  return rectangle(line, { fill: color });
}
