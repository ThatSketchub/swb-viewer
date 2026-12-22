/** Comparisons, sums and the words between conditions. */
import type { BlockCode, BlockCodeTable } from "./block-code";

export const OPERATOR_BLOCKS: BlockCodeTable = {
  true: "true",
  false: "false",
  not: ([value]) => `!${value}`,
  "+": between("+"),
  "-": between("-"),
  "*": between("*"),
  "/": between("/"),
  "%": between("%"),
  ">": between(">"),
  "<": between("<"),
  "=": between("=="),
  "&&": between("&&"),
  "||": between("||"),
};

function between(operator: string): BlockCode {
  return ([left, right]) => `${left} ${operator} ${right}`;
}

/** The operators with a value on both sides. */
const TWO_SIDED: ReadonlySet<string> = new Set("+ - * / % > < = && ||".split(" "));

/** Whether a value has to stand in brackets, because the block around it could tear it apart. */
export function needsBrackets(opCode: string, opCodeAround: string): boolean {
  const isAtRisk =
    TWO_SIDED.has(opCodeAround) || opCodeAround === "not" || opCodeAround === "repeat";
  return isAtRisk && TWO_SIDED.has(opCode);
}
