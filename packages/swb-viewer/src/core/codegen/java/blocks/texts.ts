/** Texts, and turning them into numbers and back. */
import { isEmptyText, type BlockCodeTable, type BlockValues } from "./block-code";

export const TEXT_BLOCKS: BlockCodeTable = {
  stringLength: ([text]) => `${text}.length()`,
  stringJoin: ([start, end]) => `${start}.concat(${end})`,
  stringIndex: ([part, text]) => `${text}.indexOf(${part})`,
  stringLastIndex: ([part, text]) => `${text}.lastIndexOf(${part})`,
  stringSub: ([text, from, to]) => `${text}.substring((int)(${from}), (int)(${to}))`,
  stringEquals: ([text, other]) => `${text}.equals(${other})`,
  stringContains: ([text, part]) => `${text}.contains(${part})`,
  stringReplace: ([text, part, other]) => `${text}.replace(${part}, ${other})`,
  stringReplaceFirst: ([text, pattern, other]) => `${text}.replaceFirst(${pattern}, ${other})`,
  stringReplaceAll: ([text, pattern, other]) => `${text}.replaceAll(${pattern}, ${other})`,
  trim: ([text]) => `${text}.trim()`,
  toUpperCase: ([text]) => `${text}.toUpperCase()`,
  toLowerCase: ([text]) => `${text}.toLowerCase()`,

  toNumber: ([text]) => `Double.parseDouble(${isEmptyText(text) ? '"0"' : text})`,
  // Every object has a `toString`, which is why TypeScript needs help with the type of this one.
  toString: ([number]: BlockValues) => `String.valueOf((long)(${number}))`,
  toStringWithDecimal: ([number]) => `String.valueOf(${number})`,
  toStringFormat: ([number, pattern]) => `new DecimalFormat(${pattern}).format(${number})`,
};
