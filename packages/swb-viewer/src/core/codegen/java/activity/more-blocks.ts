/** The more blocks, which are the author's own methods. */
import { splitSpec, type SpecToken } from "../../../blocks/spec";
import { moreBlockName, splitReturnType } from "../../../logic/scripts";
import type { MoreBlockEntry } from "../../../types";
import { typeOfMenu } from "./java-types";
import type { ActivityScope } from "./scope";

/** One method for every more block of the activity. */
export function moreBlockMethods(scope: ActivityScope): string[] {
  return scope.logic.moreBlocks.map((moreBlock) => methodOf(moreBlock, scope));
}

function methodOf({ key, name, spec }: MoreBlockEntry, scope: ActivityScope): string {
  const values = splitSpec(spec)
    .filter((token) => token.kind === "field")
    .map(parameter);
  return [
    `public ${returnType(name)} _${moreBlockName(name)}(${values.join(", ")}) {`,
    scope.script(key),
    "}",
  ].join("\n");
}

/** The types that Java writes in another way. */
const RETURN_TYPES: ReadonlyMap<string, string> = new Map([
  ["a|Map", "HashMap<String, Object>"],
  ["l|List String", "ArrayList<String>"],
  ["l|List Map", "ArrayList<HashMap<String, Object>>"],
]);

function returnType(name: string): string {
  const { type } = splitReturnType(name);
  if (type === null) return "void";
  // A letter for the shape of the block can come first, as in `v|View`.
  return RETURN_TYPES.get(type) ?? type.split("|").at(-1)!;
}

function parameter({ type, name }: SpecToken & { kind: "field" }): string {
  switch (type) {
    case "b":
      return `final boolean _${name}`;
    case "d":
      return `final double _${name}`;
    case "s":
      return `final String _${name}`;
    case "m": {
      const dot = name.lastIndexOf(".");
      return `final ${typeOfMenu(name.slice(0, Math.max(0, dot)))} _${name.slice(dot + 1)}`;
    }
  }
}
