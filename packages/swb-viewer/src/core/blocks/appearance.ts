import { cssColor } from "../color";
import {
  classicColor,
  classicSpec,
  extraBlock,
  UNKNOWN_BLOCK_COLOR,
  type ColorTheme,
} from "../tables/blocks";
import type { Block, SwbProject } from "../types";
import type { BlockAppearance } from "./layout";

/**
 * A more block, and a value that an event hands over. Their text is a name from the project, and no
 * other block can take their place.
 */
const NAMED_BLOCKS: ReadonlySet<string> = new Set(["definedFunc", "getArg"]);

/**
 * Tells what each block of a project looks like. Classic blocks have a fixed text and color. The
 * others come from Sketchware Pro's own additions or from the author's collection, in that order.
 */
export function createAppearance(
  project: SwbProject,
  theme: ColorTheme,
): (block: Block) => BlockAppearance {
  const customBlocks = new Map(project.customBlocks.map((block) => [block.name, block]));

  return (block) => {
    const color = classicColor(block.opCode, block.type, theme);
    if (color !== undefined) {
      return {
        // The text of a variable is its name, so only the script has it.
        spec: classicSpec(block.opCode) || block.spec,
        elseLabel: block.opCode === "ifElse" ? "else" : "",
        color,
      };
    }
    if (NAMED_BLOCKS.has(block.opCode)) {
      return { spec: block.spec, elseLabel: "", color: UNKNOWN_BLOCK_COLOR };
    }

    const extra = extraBlock(block.opCode);
    if (extra) {
      return {
        spec: block.spec || extra.spec,
        elseLabel: extra.spec2,
        color: extra.colors[theme],
      };
    }
    const custom = customBlocks.get(block.opCode);
    const ownColor = custom?.color || custom?.paletteColor;
    return {
      spec: block.spec || custom?.spec || block.opCode,
      elseLabel: custom?.spec2 ?? "",
      color: ownColor ? cssColor(ownColor) : UNKNOWN_BLOCK_COLOR,
    };
  };
}
