/** The class of a view, without the name of its package. */
import type { ViewNode } from "../../types";

/** The class of a view without its package. */
export function simpleClassName({ convert, className }: ViewNode): string {
  // The app is built from the name without its spaces.
  const name = convert.replace(/\s/g, "") || className;
  return name.slice(name.lastIndexOf(".") + 1);
}
