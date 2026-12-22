/** Writes one block, once the code of everything inside it is known. */
import type { Block } from "../../../types";
import type { BlockScope } from "../blocks";
import type { BlockCode, BlockContext } from "./block-code";
import { COMPONENT_BLOCKS } from "./components";
import { CONTROL_BLOCKS } from "./control";
import { DEVICE_BLOCKS } from "./devices";
import { FILE_BLOCKS } from "./files";
import { FIREBASE_BLOCKS } from "./firebase";
import { LIST_VIEW_BLOCKS } from "./list-views";
import { LIST_BLOCKS } from "./lists";
import { MATH_BLOCKS } from "./maths";
import { MEDIA_BLOCKS } from "./media";
import { callMoreBlock } from "./more-blocks";
import { ONLINE_VIEW_BLOCKS } from "./online-views";
import { OPERATOR_BLOCKS } from "./operators";
import { templateToJava } from "./templates";
import { TEXT_BLOCKS } from "./texts";
import { placesOf, typedValueToJava, type Place } from "./typed-values";
import { VARIABLE_BLOCKS } from "./variables";
import { VIEW_BLOCKS } from "./views";

/** The code of the classic Sketchware blocks by opCode. */
const CLASSIC_CODE: ReadonlyMap<string, BlockCode> = new Map(
  [
    VARIABLE_BLOCKS,
    LIST_BLOCKS,
    CONTROL_BLOCKS,
    OPERATOR_BLOCKS,
    TEXT_BLOCKS,
    MATH_BLOCKS,
    VIEW_BLOCKS,
    LIST_VIEW_BLOCKS,
    ONLINE_VIEW_BLOCKS,
    COMPONENT_BLOCKS,
    MEDIA_BLOCKS,
    DEVICE_BLOCKS,
    FIREBASE_BLOCKS,
    FILE_BLOCKS,
  ].flatMap((table) => Object.entries(table)),
);

/** `codeOf` gives the finished code of another block by id. */
export function blockToJava(
  block: Block,
  scope: BlockScope,
  codeOf: (id: string) => string,
): string {
  const places = placesOf(block.spec);
  const values = valuesToJava(block, places, scope, codeOf);
  if (isMenuEmpty(places, values)) return "";

  const context: BlockContext = {
    block,
    scope,
    inside: block.subStack1 >= 0 ? codeOf(String(block.subStack1)) : "",
    insideElse: block.subStack2 >= 0 ? codeOf(String(block.subStack2)) : "",
  };
  if (block.opCode === "definedFunc") return callMoreBlock(values, places, context);

  const classic = CLASSIC_CODE.get(block.opCode);
  if (classic === undefined) return templateToJava(values, context);
  if (typeof classic === "string") return classic;
  const [first = "", second = "", third = "", fourth = ""] = values;
  return classic([first, second, third, fourth], context);
}

/** One value for every place. A damaged block can have fewer or more values than places. */
function valuesToJava(
  { parameters }: Block,
  places: readonly Place[],
  scope: BlockScope,
  codeOf: (id: string) => string,
): string[] {
  const count = Math.max(parameters.length, places.length);
  return Array.from({ length: count }, (_, index) => {
    const parameter = parameters[index] ?? "";
    const place = places[index];
    if (!parameter.startsWith("@")) return typedValueToJava(parameter, place, scope);
    const code = codeOf(parameter.slice(1));
    return code === "" && place?.kind === "text" ? '""' : code;
  });
}

/** Sketchware Pro writes no code for a block as long as the author picked nothing in a menu. */
function isMenuEmpty(places: readonly Place[], values: readonly string[]): boolean {
  return (
    places.some(({ menu }, index) => menu !== null && values[index] === "") &&
    !places.some(({ menu }) => menu === "")
  );
}
