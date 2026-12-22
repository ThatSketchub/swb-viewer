/** Drawables and colors that change with the state of a view, such as pressed or disabled. */
import { childElements, type XmlElement } from "./xml";

/** A view that nobody touches is enabled and in a window that has the focus. */
const STATES_OF_A_RESTING_VIEW: ReadonlySet<string> = new Set([
  "android:state_enabled",
  "android:state_window_focused",
]);

/** The item of a `<selector>` that Android shows for a view that nobody touches. */
export function defaultItem(selector: XmlElement): XmlElement | null {
  return childElements(selector).find((item) => item.name === "item" && fitsAtRest(item)) ?? null;
}

function fitsAtRest(item: XmlElement): boolean {
  for (const [name, value] of item.attributes) {
    if (!name.includes("state_")) continue;
    if ((value === "true") !== STATES_OF_A_RESTING_VIEW.has(name)) return false;
  }
  return true;
}
