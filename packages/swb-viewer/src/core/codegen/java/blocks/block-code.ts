/** What the tables with the code of the classic blocks are made of. */
import type { Block } from "../../../types";
import { withoutMarks } from "../../marks";
import type { BlockScope } from "../blocks";

/** The Java code of the values of a block, in the order of its text. Unused ones are empty. */
export type BlockValues = readonly [string, string, string, string];

/** A block with its place and the code of everything inside it. */
export interface BlockContext {
  block: Block;
  scope: BlockScope;
  /** The code of the blocks inside, or of the ones before `else`. Empty when there are none. */
  inside: string;
  /** The code of the blocks after `else`. Empty when there are none. */
  insideElse: string;
}

/** The code of a block, or a function that puts it together. */
export type BlockCode = string | ((values: BlockValues, context: BlockContext) => string);

/** The code of some blocks by opCode. */
export type BlockCodeTable = Readonly<Record<string, BlockCode>>;

/** Puts several lines of code together. */
export function lines(...parts: string[]): string {
  return parts.join("\n");
}

/** Whether a value is a text without anything in it. */
export function isEmptyText(value: string): boolean {
  return withoutMarks(value) === '""';
}

/** Sketchware Pro writes nothing for some blocks as long as one of these values is an empty text. */
export function unlessEmpty(required: readonly string[], code: string): string {
  return required.some(isEmptyText) ? "" : code;
}

/** The name of a picture without the ending `.9`, which marks the ones that can be stretched. */
export function pictureName(value: string): string {
  return value.replaceAll(".9", "");
}
