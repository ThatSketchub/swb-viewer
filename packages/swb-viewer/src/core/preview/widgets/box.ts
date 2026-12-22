/** Sizes and places: padding, limits, gravity and the room that is left for the content. */
import {
  horizontalAlignment,
  parseGravity,
  verticalAlignment,
  type Alignment,
} from "../layout/gravity";
import { readPadding } from "../layout/settings";
import { drawablePadding, drawableSize } from "../resources/drawable-shapes";
import { addInsets, NO_PADDING } from "../resources/insets";
import type { Insets, Limit, Size, WidgetInput } from "../widget";
import { attribute, sizeAttribute } from "./attributes";
import { chosenBackground } from "./background";

export { addInsets, NO_PADDING };

/** A part of a view, in dp from its upper left corner. */
export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** `left` is for a text that stays there even when it runs from right to left. */
export type Side = "start" | "left" | "center" | "end";

/** Where the content goes when there is more room than it needs. */
export interface Placement {
  horizontal: Side;
  vertical: Side;
}

/** The smallest size there is. */
export const NO_SIZE: Size = { width: 0, height: 0 };

/** In the middle of the view. */
export const CENTER: Placement = { horizontal: "center", vertical: "center" };

/** Where Android puts a text without a gravity. */
export const TOP_LEFT: Placement = { horizontal: "start", vertical: "start" };

/** At the start of the line, and halfway down. */
export const CENTER_LEFT: Placement = { horizontal: "start", vertical: "center" };

/** The same room on opposite sides. */
export function evenPadding(horizontal: number, vertical = horizontal): Insets {
  return { left: horizontal, top: vertical, right: horizontal, bottom: vertical };
}

/**
 * The padding of a view. `standard` is for the sides that the author did not set. For most views
 * that is the room that their background asks for.
 */
export function paddingOf(input: WidgetInput, standard = backgroundPadding(input)): Insets {
  const { view, attributes, context } = input;
  const extra = { all: attributes, hides: (name: string) => attributes.has(name) };
  return readPadding("android:padding", view.layout, extra, context.resources, standard);
}

/** The room that the background keeps free. */
export function backgroundPadding(input: WidgetInput): Insets {
  const background = chosenBackground(input);
  return (background && drawablePadding(background)) ?? NO_PADDING;
}

/** What is left of a view inside its padding. */
export function areaInside(width: number, height: number, padding: Insets): Area {
  return {
    x: padding.left,
    y: padding.top,
    width: Math.max(0, width - padding.left - padding.right),
    height: Math.max(0, height - padding.top - padding.bottom),
  };
}

/** The size that a view gets when it asks for `wanted`. */
export function fit(wanted: number, limit: Limit): number {
  if (limit.mode === "exactly") return limit.size;
  return limit.mode === "atMost" ? Math.min(wanted, limit.size) : wanted;
}

/** The size of a view that takes all the room it is offered. */
export function fill(limit: Limit, withoutLimit: number): number {
  return limit.mode === "unlimited" ? withoutLimit : limit.size;
}

/** The size for a content of this size, with the padding and the smallest size of the view. */
export function sizeAround(
  input: WidgetInput,
  content: Size,
  padding: Insets,
  width: Limit,
  height: Limit,
  minimum = NO_SIZE,
): Size {
  const smallest = minimumSize(input, minimum);
  return {
    width: fit(Math.max(content.width + padding.left + padding.right, smallest.width), width),
    height: fit(Math.max(content.height + padding.top + padding.bottom, smallest.height), height),
  };
}

/** Android never makes a view smaller than the picture or shape in its background. */
export function minimumSize(input: WidgetInput, standard = NO_SIZE): Size {
  const background = chosenBackground(input);
  const behind = background ? drawableSize(background) : NO_SIZE;
  return {
    width: Math.max(sizeAttribute(input, "android:minWidth") ?? standard.width, behind.width),
    height: Math.max(sizeAttribute(input, "android:minHeight") ?? standard.height, behind.height),
  };
}

/** Moves content of size `size` to its side of the room. Content that is too large starts at 0. */
export function offsetIn(room: number, size: number, side: Side): number {
  if (side === "start" || side === "left" || size >= room) return 0;
  return side === "center" ? (room - size) / 2 : room - size;
}

/** Reads Android's gravity. A gravity for one direction puts the content at the start of the other. */
export function placementOf(input: WidgetInput, standard: Placement): Placement {
  const typed = attribute(input, "android:gravity") ?? "";
  const gravity = parseGravity(typed) || input.view.layout.gravity;
  if (gravity === 0) return standard;
  const horizontal = sideOf(horizontalAlignment(gravity));
  const isLeft = horizontalAlignment(gravity) === "start" && !typed.includes("start");
  return {
    horizontal: isLeft ? "left" : horizontal,
    vertical: sideOf(verticalAlignment(gravity)),
  };
}

function sideOf(alignment: Alignment): Side {
  return alignment === "center" || alignment === "end" ? alignment : "start";
}
