/** Calls of the more blocks, which are the author's own methods. */
import { withoutMarks } from "../../marks";
import type { BlockContext } from "./block-code";
import { menuValueToJava, typedValueToJava, type Place } from "./typed-values";

/** Runs a more block, or takes the value that it returns. */
export function callMoreBlock(
  values: readonly string[],
  places: readonly Place[],
  { block, scope }: BlockContext,
): string {
  const given = values.map((value, index) => {
    const place = places[index];
    if (value === "") return typedValueToJava("", place, scope);
    if (!place?.menu) return value;

    // Sketchware Pro treats the finished code of a value like something that was picked from the
    // menu. With view binding, the view that an event calls `_view` becomes `binding.View`.
    const code = withoutMarks(value);
    const changed = menuValueToJava(code, place.menu, scope);
    if (changed === code) return value;
    const valueId = block.parameters[index]?.slice(1) ?? "";
    return scope.marks.block(scope.scriptKey, valueId, changed);
  });

  const name = block.spec.split(" ", 1)[0];
  const end = block.type === " " ? ";" : "";
  return `_${name}(${given.join(", ")})${end}`;
}
