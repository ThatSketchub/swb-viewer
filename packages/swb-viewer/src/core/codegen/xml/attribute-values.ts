/** How the values of a view are written in XML. */
import type { ColorInt } from "../../types";
import { withLineFeeds } from "../marks";

/** Android writes a color without its opacity when it is solid: `#1976D2` or `#801976D2`. */
function colorText(color: ColorInt): string {
  if (color === 0) return "#00000000";
  const digits = (color >>> 0).toString(16).padStart(8, "0").toUpperCase();
  const opacity = digits.slice(0, 2);
  return opacity === "FF" || opacity === "00" ? `#${digits.slice(2)}` : `#${digits}`;
}

/** A color resource wins over the color. Its name can be saved with or without `@color/`. */
export function colorOrResource(color: ColorInt, resource: string | null): string {
  if (resource === null) return colorText(color);
  const isComplete = resource.startsWith("?") || resource.startsWith("@color/");
  return isComplete ? resource : `@color/${resource}`;
}

const HORIZONTAL = 0x07;
const CENTER_HORIZONTAL = 0x01;
const LEFT = 0x03;
const RIGHT = 0x05;
const VERTICAL = 0x70;
const CENTER_VERTICAL = 0x10;
const TOP = 0x30;
const BOTTOM = 0x50;

/** Writes a gravity bit field as names, for example `center_horizontal|bottom`. */
export function gravityText(gravity: number): string {
  const horizontal = gravity & HORIZONTAL;
  const vertical = gravity & VERTICAL;
  const names: string[] = [];

  if (horizontal === CENTER_HORIZONTAL) {
    names.push("center_horizontal");
  } else {
    if ((horizontal & LEFT) === LEFT) names.push("left");
    if ((horizontal & RIGHT) === RIGHT) names.push("right");
  }
  if (vertical === CENTER_VERTICAL) {
    names.push("center_vertical");
  } else {
    if ((vertical & TOP) === TOP) names.push("top");
    if ((vertical & BOTTOM) === BOTTOM) names.push("bottom");
  }
  return names.join("|");
}

/** A width or height, where -1 and -2 have names. */
export function sizeText(size: number): string {
  if (size === -1) return "match_parent";
  if (size === -2) return "wrap_content";
  return `${size}dp`;
}

const ESCAPES: ReadonlyMap<string, string> = new Map([
  ["?", "\\?"],
  ["@", "\\@"],
  ['"', "&quot;"],
  ["&", "&amp;"],
  ["<", "&lt;"],
  [">", "&gt;"],
  ["\n", "\\n"],
]);

/** Escapes a text for an attribute. A text that starts with `@` names a resource and stays as is. */
export function textValue(text: string): string {
  if (text.startsWith("@")) return text;
  return withLineFeeds(text).replace(/[?@"&<>\n]/g, (letter) => ESCAPES.get(letter) ?? letter);
}

/** An image by its name. Android only allows lower case there. */
export function drawableName(imageName: string): string {
  return `@drawable/${imageName.toLowerCase()}`;
}
