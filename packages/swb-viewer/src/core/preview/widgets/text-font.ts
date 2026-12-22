/** Finds the font of a text: one of the project, or one of Android. */
import { ROBOTO, type FontMetrics } from "../../text/layout";
import { MONOSPACE_FONT_STACK } from "../../text/measure";
import { fontMetrics } from "../resources/fonts";
import { parseReference } from "../resources/references";
import type { PreviewContext } from "../types";
import type { WidgetInput } from "../widget";
import { attribute } from "./attributes";

/** The font that a text is measured and drawn with. */
export interface TextFont {
  /** The name of a font in the project, or `null` for one of Android. */
  name: string | null;
  isMonospace: boolean;
  /** The CSS name. Left out for the standard font of Android. */
  family?: string;
  metrics: FontMetrics;
}

/** Roboto, the font of Android. */
export const STANDARD_FONT: TextFont = { name: null, isMonospace: false, metrics: ROBOTO };

/** The font of Android whose letters are all equally wide. It is as high as Roboto. */
export const MONOSPACE_FONT: TextFont = {
  name: null,
  isMonospace: true,
  family: MONOSPACE_FONT_STACK,
  metrics: ROBOTO,
};

/** `android:fontFamily` of the view, or that of its theme. */
export function fontFamilyOf(input: WidgetInput): string {
  const typed = attribute(input, "android:fontFamily", "app:fontFamily");
  return typed ?? themeFontFamily(input.context);
}

function themeFontFamily({ resources }: PreviewContext): string {
  return resources.theme.attributes.get("fontFamily") ?? "";
}

/** The font that a view asks for. */
export function fontOf(input: WidgetInput): TextFont {
  if (attribute(input, "android:typeface") === "monospace") return MONOSPACE_FONT;
  return readFont(input.context, fontFamilyOf(input));
}

/** The font of all texts that do not ask for another one. */
export function themeFont(context: PreviewContext): TextFont {
  return readFont(context, themeFontFamily(context));
}

function readFont({ project, fontFamily }: PreviewContext, value: string): TextFont {
  if (value === "monospace") return MONOSPACE_FONT;
  const reference = parseReference(value);
  if (!reference || reference.type === "attr") return STANDARD_FONT;
  const { name } = reference;
  const family = fontFamily(name);
  // The size of the text fits to the font that it is drawn with.
  return family
    ? { name, isMonospace: false, family, metrics: fontMetrics(project, name) ?? ROBOTO }
    : { ...STANDARD_FONT, name };
}
