/** The extra XML attributes that an author typed for a view. */
import type { ViewNode } from "../../types";
import type { Attributes } from "../widget";
import { readAttributes } from "./xml";

/** The attributes that the author typed for a view. */
export interface ExtraAttributes {
  /** By name with the prefix, for example `android:elevation`. */
  all: Attributes;
  /**
   * Whether the app leaves out a setting of the view, for example `android:alpha`, because the
   * author wrote the same attribute or asked for it to be removed.
   */
  hides(name: string): boolean;
}

const NONE: ExtraAttributes = { all: new Map(), hides: () => false };

/** More text than this in one view is no layout any more. */
const MAX_LENGTH = 100_000;

/** Reads what the author typed for the view and what its parent gives it. */
export function readExtraAttributes(view: ViewNode): ExtraAttributes {
  const parentAttributes = Object.entries(view.parentAttributes);
  if (parentAttributes.length === 0 && view.inject.trim() === "") return NONE;

  const all = readInjectedAttributes(view.inject);
  const own = new Set([...all.keys()].map(withoutPrefix));
  const removed = new Set((all.get("tools:replace") ?? "").split(","));
  for (const [name, value] of parentAttributes) if (!all.has(name)) all.set(name, value);
  return { all, hides: (name) => own.has(withoutPrefix(name)) || removed.has(name) };
}

/** The attributes of a layout's root, which stand in the project one by one. */
export function toExtraAttributes(attributes: Readonly<Record<string, string>>): ExtraAttributes {
  const all = new Map(Object.entries(attributes));
  const names = new Set([...all.keys()].map(withoutPrefix));
  return { all, hides: (name) => names.has(withoutPrefix(name)) };
}

/** Reads the text of `ViewNode.inject`. Something that is no attribute is skipped. */
export function readInjectedAttributes(text: string): Map<string, string> {
  // Some authors type a space behind the colon of a name.
  const source = ` ${text.slice(0, MAX_LENGTH).replace(/: +/g, ":")}`;
  const result = new Map<string, string>();
  const nextWord = /\s*\S*/y;
  for (let position = 0; position < source.length; position = nextWord.lastIndex) {
    const { attributes, end } = readAttributes(source, position);
    for (const [name, value] of attributes) {
      // The app is built from the text without its spaces, also without those inside a value.
      if (!result.has(name)) result.set(name, value.replaceAll(" ", ""));
    }
    nextWord.lastIndex = end;
    nextWord.exec(source);
  }
  return result;
}

function withoutPrefix(name: string): string {
  return name.slice(name.indexOf(":") + 1);
}
