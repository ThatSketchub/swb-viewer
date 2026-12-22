/** Turns the blocks of a script into Java statements. */
import type { Block, SwbProject } from "../../types";
import type { AppFacts } from "../facts";
import { withLineFeeds, type CodeMarks } from "../marks";
import { blockToJava } from "./blocks/block-to-java";
import { commentToJava } from "./blocks/comments";
import { needsBrackets } from "./blocks/operators";
import { templateOf } from "./blocks/templates";

/** What a block has to know about the place that it is in. */
export interface BlockScope {
  project: SwbProject;
  facts: AppFacts;
  /** The class that the code is in, for example `MainActivity`. */
  className: string;
  /** The key of the script in `ActivityLogic.scripts`. */
  scriptKey: string;
  marks: CodeMarks;
}

/** A project can be damaged or made to do harm, so there is a limit to everything. */
const DEEPEST_NESTING = 500;
/** In characters. The code of a value counts again for every block around it. */
const LONGEST_SCRIPT = 10_000_000;

const TOO_DEEP = commentToJava(
  "The blocks in this place are nested too deeply to show their code.",
);
/** Stands in the place of a script with more code than a page can show. */
export const SCRIPT_TOO_LONG = commentToJava("This script is too long to show its code.");

interface ReachedBlock {
  block: Block;
  /** The opCode of the block that has this one as a value. Empty when this one is a statement. */
  opCodeAround: string;
  /** How many blocks this one is inside of. */
  depth: number;
}

/**
 * The statements without indentation, with a mark around every block, also around the ones that are
 * values of others. The lines end with `\n`.
 */
export function blocksToJava(blocks: readonly Block[], scope: BlockScope): string {
  const [first] = blocks;
  if (!first) return "";
  const reached = reachableBlocks(first, blocks);
  const finished = createCodeStore(blocks);
  let room = LONGEST_SCRIPT;

  // From the last block to the first, so that everything inside a block is finished before it.
  for (let at = reached.length - 1; at >= 0; at--) {
    const { block, opCodeAround, depth } = reached[at]!;
    const isTooDeep = depth > DEEPEST_NESTING;
    let code = isTooDeep ? TOO_DEEP : blockToJava(block, scope, finished.take);

    // Reading a long template takes time too, even when nothing comes out of it.
    room -= code.length + (templateOf(block.opCode, scope.project)?.length ?? 0);
    if (room < 0) return SCRIPT_TOO_LONG;

    if (needsBrackets(block.opCode, opCodeAround)) code = `(${code})`;
    code = scope.marks.block(scope.scriptKey, block.id, code);
    if (block.nextBlock >= 0 && !isTooDeep) {
      code = (code && `${code}\n`) + finished.take(String(block.nextBlock));
    }
    finished.put(block.id, code);
  }
  return withLineFeeds(finished.take(first.id));
}

/**
 * Keeps the code of a block and of the ones after it, until the block around them takes it.
 *
 * Every block can be taken once. That way a block that contains itself comes to an end, and the
 * text cannot grow without limit.
 */
function createCodeStore(blocks: readonly Block[]) {
  const opCodes = new Map(blocks.map(({ id, opCode }) => [id, opCode]));
  const codes = new Map<string, string>();
  return {
    put: (id: string, code: string) => {
      codes.set(id, code);
    },
    take: (id: string): string => {
      const code = codes.get(id);
      codes.delete(id);
      const opCode = opCodes.get(id);
      if (code !== undefined || opCode === undefined) return code ?? "";
      return commentToJava(
        `The block "${opCode}" is already used in another place of this script.`,
      );
    },
  };
}

/** The first block and everything that belongs to it. A block comes after the one that it is in. */
function reachableBlocks(first: Block, blocks: readonly Block[]): ReachedBlock[] {
  const waiting = new Map(blocks.map((block) => [block.id, block]));
  const reached: ReachedBlock[] = [{ block: first, opCodeAround: "", depth: 0 }];
  waiting.delete(first.id);

  const reach = (id: string | number, opCodeAround: string, depth: number) => {
    const block = waiting.get(String(id));
    if (!block) return;
    waiting.delete(block.id);
    reached.push({ block, opCodeAround, depth });
  };
  // The list grows while the loop goes through it.
  for (const { block, depth } of reached) {
    if (depth > DEEPEST_NESTING) continue;
    for (const parameter of block.parameters) {
      if (parameter.startsWith("@")) reach(parameter.slice(1), block.opCode, depth + 1);
    }
    reach(block.subStack1, "", depth + 1);
    reach(block.subStack2, "", depth + 1);
    reach(block.nextBlock, "", depth);
  }
  return reached;
}
