/** The text styles of Android and Material Design that authors choose by name. */
import type { FontWeight } from "../../text/measure";
import type { WidgetInput } from "../widget";
import { attribute } from "./attributes";

/** What a text style of Material Components sets. */
export interface TextAppearance {
  size: number;
  weight?: FontWeight;
  isCapitals?: boolean;
  /** As a part of the text size. */
  letterSpacing?: number;
}

/** By the last part of the name. The first two groups are Material 2 and Material 3. */
const APPEARANCES: ReadonlyMap<string, TextAppearance> = new Map([
  ["headline1", { size: 96, letterSpacing: -0.016 }],
  ["headline2", { size: 60, letterSpacing: -0.008 }],
  ["headline3", { size: 48 }],
  ["headline4", { size: 34, letterSpacing: 0.007 }],
  ["headline5", { size: 24 }],
  ["headline6", { size: 20, weight: 500, letterSpacing: 0.0125 }],
  ["subtitle1", { size: 16, letterSpacing: 0.009 }],
  ["subtitle2", { size: 14, weight: 500, letterSpacing: 0.007 }],
  ["body1", { size: 16, letterSpacing: 0.031 }],
  ["body2", { size: 14, letterSpacing: 0.018 }],
  ["caption", { size: 12, letterSpacing: 0.033 }],
  ["button", { size: 14, weight: 500, isCapitals: true, letterSpacing: 0.089 }],
  ["overline", { size: 10, isCapitals: true, letterSpacing: 0.167 }],

  ["displaylarge", { size: 57 }],
  ["displaymedium", { size: 45 }],
  ["displaysmall", { size: 36 }],
  ["headlinelarge", { size: 32 }],
  ["headlinemedium", { size: 28 }],
  ["headlinesmall", { size: 24 }],
  ["titlelarge", { size: 22 }],
  ["titlemedium", { size: 16, weight: 500, letterSpacing: 0.009 }],
  ["titlesmall", { size: 14, weight: 500, letterSpacing: 0.007 }],
  ["bodylarge", { size: 16, letterSpacing: 0.031 }],
  ["bodymedium", { size: 14, letterSpacing: 0.018 }],
  ["bodysmall", { size: 12, letterSpacing: 0.033 }],
  ["labellarge", { size: 14, weight: 500, letterSpacing: 0.007 }],
  ["labelmedium", { size: 12, weight: 500, letterSpacing: 0.042 }],
  ["labelsmall", { size: 11, weight: 500, letterSpacing: 0.045 }],

  ["display4", { size: 112 }],
  ["display3", { size: 56 }],
  ["display2", { size: 45 }],
  ["display1", { size: 34 }],
  ["headline", { size: 24 }],
  ["title", { size: 20, weight: 500 }],
  ["subhead", { size: 16 }],
  ["large", { size: 22 }],
  ["medium", { size: 18 }],
  ["small", { size: 14 }],
  ["tabwidget", { size: 14, weight: 500 }],
]);

/** Reads `@style/TextAppearance.AppCompat.Large`, `?attr/textAppearanceBodyLarge` and so on. */
export function textAppearanceOf(
  input: WidgetInput,
  attributeName = "android:textAppearance",
): TextAppearance | null {
  const value = attribute(input, attributeName);
  const lastPart = value?.split(/[./]/).pop() ?? "";
  return APPEARANCES.get(lastPart.replace(/^textAppearance/, "").toLowerCase()) ?? null;
}
