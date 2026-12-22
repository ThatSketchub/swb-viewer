/** What the views of a project are called in the code of an activity. */
import { viewClassName } from "../../../tables/view-types";
import type { ViewNode } from "../../../types";
import { bindingFieldName } from "../../names";
import { readTypedAttributes } from "../../xml/typed-attributes";
import type { ActivityScope } from "./scope";

/** A view of the screen: `button1`, or `binding.button1` with view binding. */
export function viewInCode({ facts }: ActivityScope, id: string): string {
  return facts.usesViewBinding ? `binding.${bindingFieldName(id)}` : id;
}

/** A view of the drawer: `_drawer_button1`, or `binding.drawer.button1` with view binding. */
export function drawerViewInCode({ facts }: ActivityScope, id: string): string {
  return facts.usesViewBinding ? `binding.drawer.${bindingFieldName(id)}` : `_drawer_${id}`;
}

/**
 * The class of a view. The one that the author picked comes without its package, so that
 * `com.google.android.material.chip.Chip` becomes `Chip`.
 */
export function classInCode({ convert, type }: ViewNode): string {
  const firstDot = convert.indexOf(".");
  const lastDot = convert.lastIndexOf(".");
  // Sketchware Pro only shortens names with at least two dots.
  const name = firstDot === lastDot ? convert : convert.slice(lastDot + 1);
  return name || viewClassName(type);
}

/** Whether the layout has the id of the view. The author can take it out with `tools:replace`. */
export function hasId({ inject }: ViewNode): boolean {
  return !readTypedAttributes(inject).replaced.has("android:id");
}

/** Whether the class of the activity has a field for the view. An `<include>` has none. */
export function hasField(view: ViewNode): boolean {
  return view.convert !== "include" && hasId(view);
}
