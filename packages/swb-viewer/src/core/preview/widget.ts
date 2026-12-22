/** How the layout engine talks to the widgets, such as a button or a text view. */
import type { ViewNode } from "../types";
import type { PreviewContext, Shape } from "./types";

/** In dp. */
export interface Size {
  width: number;
  height: number;
}

/** A space at each side, in dp. */
export interface Insets {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A width or height that a view may use, as in Android's `MeasureSpec`. */
export type Limit =
  { mode: "exactly"; size: number } | { mode: "atMost"; size: number } | { mode: "unlimited" };

/** The extra attributes of a view: the ones from `inject` and `parentAttributes` together. */
export type Attributes = ReadonlyMap<string, string>;

/** The view that a widget measures or draws, with what is known about it. */
export interface WidgetInput {
  view: ViewNode;
  /** With the namespace, for example `android:elevation` or `app:cornerRadius`. */
  attributes: Attributes;
  context: PreviewContext;
}

/** A kind of view without other views inside. */
export interface Widget {
  /**
   * The size that the view wants, with its padding. The engine has already dealt with a fixed size:
   * a limit says `exactly` when the view has no choice.
   */
  measure(input: WidgetInput, width: Limit, height: Limit): Size;
  /**
   * Draws everything of the view, its background included. `width` and `height` are the final size.
   */
  draw(input: WidgetInput, width: number, height: number): Shape[];
  /**
   * The distance from the top to the first line of text, for views that line up their text in a
   * horizontal LinearLayout. `null` when the view has no text.
   */
  baseline?(input: WidgetInput, width: number, height: number): number | null;
}
