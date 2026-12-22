/** The background that the author gave a view, and other drawables. */
import { cssColor, NO_COLOR } from "../../color";
import type { ViewNode } from "../../types";
import { drawDrawable } from "../resources/drawable-shapes";
import type { Drawable } from "../resources/drawables";
import type { CssColor, Shape } from "../types";
import type { WidgetInput } from "../widget";
import { attribute, colorAttribute, sizeAttribute } from "./attributes";
import { tintShapes } from "./shapes";

const NOTHING: Drawable = { kind: "layers", layers: [] };

/** `null` when the author chose none, so that the widget keeps its own. */
export function chosenBackground(input: WidgetInput): Drawable | null {
  const typed = attribute(input, "android:background");
  if (typed !== null) return drawableOf(input, typed) ?? NOTHING;

  const picture = savedPicture(input.view);
  if (picture) return drawableOf(input, `@drawable/${picture}`) ?? NOTHING;
  const color = savedBackgroundColor(input);
  if (!color) return null;
  return drawableOfTheme(input) ?? { kind: "color", color };
}

/**
 * In the place for a color of the theme, authors also save its drawables, such as
 * `?attr/selectableItemBackground`. The number of the color beside it means nothing then.
 */
function drawableOfTheme(input: WidgetInput): Drawable | null {
  const { backgroundColor, backgroundResColor } = input.view.layout;
  if (backgroundColor === 0 || !backgroundResColor?.startsWith("?")) return null;
  return drawableOf(input, backgroundResColor);
}

/** Reads a value such as `@drawable/name` or `#ff0000`. */
export function drawableOf({ context }: WidgetInput, value: string): Drawable | null {
  return context.resources.drawable(value);
}

/** The drawable in the first of these attributes that the author typed. */
export function drawableAttribute(input: WidgetInput, ...names: string[]): Drawable | null {
  const value = attribute(input, ...names);
  return value ? drawableOf(input, value) : null;
}

/** The app gives a picture its name in small letters, and without the `.9` of a stretchable one. */
function savedPicture({ layout }: ViewNode): string | null {
  const name = layout.backgroundResource;
  return name && name.toUpperCase() !== "NONE" ? name.replace(/\.9$/, "").toLowerCase() : null;
}

/** The background color from the properties of the view, or `null` when there is none. */
export function savedBackgroundColor({ view, context }: WidgetInput): CssColor | null {
  const { backgroundColor, backgroundResColor } = view.layout;
  if (backgroundColor === NO_COLOR) return null;
  const named =
    backgroundColor !== 0 && backgroundResColor ? context.color(backgroundResColor) : null;
  return named ?? savedColor(backgroundColor);
}

/** A color as the app gets it: one without any opacity becomes a full color, except for 0. */
export function savedColor(color: number): CssColor {
  const isPlain = color !== 0 && color >>> 24 === 0;
  return cssColor(isPlain ? color | 0xff000000 : color);
}

/** Draws a background over the whole view. Its shadow follows its outline. */
export function drawBackground(
  background: Drawable | null,
  width: number,
  height: number,
  elevation = 0,
): Shape[] {
  if (!background) return [];
  const [first, ...others] = drawDrawable(background, { x: 0, y: 0, width, height });
  if (!first) return [];
  // Only a filled shape has a shadow. Android gives none to a picture or to a mere line.
  const hasShadow = elevation > 0 && first.kind === "rect" && first.fill !== undefined;
  return [hasShadow ? { ...first, elevation } : first, ...others];
}

/** Draws what the author chose, for a widget without a background of its own. */
export function drawChosenBackground(
  input: WidgetInput,
  width: number,
  height: number,
  elevation = elevationOf(input),
): Shape[] {
  const shapes = drawBackground(chosenBackground(input), width, height, elevation);
  const tint = colorAttribute(input, "android:backgroundTint", "app:backgroundTint");
  return tint ? tintShapes(shapes, tint) : shapes;
}

/** How high a view is raised above what is behind it. Its shadow depends on it. */
export function elevationOf(input: WidgetInput, standard = 0): number {
  return sizeAttribute(input, "android:elevation") ?? standard;
}
