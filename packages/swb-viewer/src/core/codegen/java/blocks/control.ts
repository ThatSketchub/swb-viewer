/** Conditions, loops, and code that the author wrote. */
import { lines, type BlockCodeTable } from "./block-code";

export const CONTROL_BLOCKS: BlockCodeTable = {
  if: ([condition], { inside }) => lines(`if (${condition}) {`, inside, "}"),
  ifElse: ([condition], { inside, insideElse }) =>
    lines(`if (${condition}) {`, inside, "} else {", insideElse, "}"),
  forever: (_, { inside }) => lines("while(true) {", inside, "}"),
  repeat: ([times], { block, inside }) => {
    const counter = `_repeat${block.id}`;
    return lines(
      `for(int ${counter} = 0; ${counter} < (int)(${times}); ${counter}++) {`,
      inside,
      "}",
    );
  },
  break: "break;",
  addSourceDirectly: (_, { block }) => block.parameters[0] ?? "",
};
