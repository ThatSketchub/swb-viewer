/** Reads the extra attributes that the author typed for a view. */
import { clamp, parseNumber } from "../resources/numbers";
import type { CssColor } from "../types";
import type { WidgetInput } from "../widget";

/** Larger sizes do not fit on any screen, and very large ones would break the arithmetic. */
const LARGEST_SIZE = 10_000;

/** The first of these attributes that the author typed, or `null`. */
export function attribute({ attributes }: WidgetInput, ...names: string[]): string | null {
  for (const name of names) {
    const value = attributes.get(name);
    if (value !== undefined) return value.trim();
  }
  return null;
}

/** A distance such as `12dp`, in dp. It can be negative. */
export function lengthAttribute(input: WidgetInput, ...names: string[]): number | null {
  const value = attribute(input, ...names);
  const length = value ? input.context.resources.dimension(value) : null;
  return length === null ? null : clamp(length, -LARGEST_SIZE, LARGEST_SIZE, 0);
}

/** The same for everything that cannot be smaller than nothing, such as a width or a corner. */
export function sizeAttribute(input: WidgetInput, ...names: string[]): number | null {
  const length = lengthAttribute(input, ...names);
  return length === null ? null : Math.max(0, length);
}

/** A plain number, or `null` when the author typed none. */
export function numberAttribute(input: WidgetInput, ...names: string[]): number | null {
  const number = parseNumber(attribute(input, ...names) ?? undefined);
  return number !== null && Number.isFinite(number) ? number : null;
}

/** `true` or `false`, or `null` when the author typed neither. */
export function flagAttribute(input: WidgetInput, ...names: string[]): boolean | null {
  const value = attribute(input, ...names);
  if (value === "true") return true;
  return value === "false" ? false : null;
}

/** A color, or `null` when the author typed none. */
export function colorAttribute(input: WidgetInput, ...names: string[]): CssColor | null {
  const value = attribute(input, ...names);
  return value ? input.context.color(value) : null;
}

/** The last part of the style that the author chose, such as `OutlinedButton`, or an empty text. */
export function styleName(input: WidgetInput): string {
  return (attribute(input, "style") ?? "").replace(/^[@?].*\//, "");
}
