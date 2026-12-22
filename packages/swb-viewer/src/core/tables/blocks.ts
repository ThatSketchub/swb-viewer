/** What the blocks look like that Sketchware Pro brings along: their text, color and menus. */
import { CLASSIC_BLOCKS } from "./data/classic-blocks";
import { BLOCK_COLORS, type BlockColor } from "./data/colors";
import { EXTRA_BLOCKS } from "./data/extra-blocks";
import { MENU_LABELS, MENUS_BY_SHAPE } from "./data/menus";

/** Sketchware Pro adjusts its block colors a little to the color theme that it runs in. */
export type ColorTheme = "light" | "dark";

/** A block that comes with Sketchware Pro without being one of the classic Sketchware blocks. */
export interface ExtraBlock {
  /** The opCode that scripts use. */
  name: string;
  /** The shape, in the same letters as `Block.type`. */
  type: string;
  typeName: string;
  spec: string;
  /** The text between the two parts of an `e` block, or an empty string. */
  spec2: string;
  /** Java code with a `%s` or `%1$s` for every value. Its lines end with `\n`. */
  code: string;
  colors: Record<ColorTheme, string>;
}

/** The color of a block that nothing is known about. */
export const UNKNOWN_BLOCK_COLOR = "#8a55d7";

const CLASSIC_SPECS = new Map<string, string>([
  // The word between the two parts of `ifElse`. It is not a block of its own, so it has no color.
  ["else", "else"],
  ...CLASSIC_BLOCKS.flatMap(({ blocks }) => Object.entries(blocks)),
]);

const CLASSIC_COLORS = new Map(
  CLASSIC_BLOCKS.flatMap(({ color, blocks }) =>
    Object.keys(blocks).map((opCode): [string, BlockColor] => [opCode, color]),
  ),
);

const HEADER_COLOR: BlockColor = "#c88330";
const TEXT_RESOURCE_COLOR: BlockColor = "#7c83db";
const VARIABLE_COLOR: BlockColor = "#ee7d16";

/** A `getVar` block for a view, a component or a list has the color of the blocks that use it. */
const VARIABLE_COLOR_BY_TYPE = new Map<string, BlockColor>([
  ["v", "#4a6cd4"],
  ["p", "#2ca5e2"],
  ["l", "#cc5b22"],
]);

const EXTRA_BLOCK_BY_NAME = new Map(
  EXTRA_BLOCKS.flatMap(({ color, blocks }) =>
    Object.entries(blocks).map(([name, [type, spec, code, more]]): [string, ExtraBlock] => [
      name,
      {
        name,
        type,
        typeName: more?.typeName ?? "",
        spec,
        spec2: more?.spec2 ?? "",
        code,
        colors: BLOCK_COLORS[color],
      },
    ]),
  ),
);

const LABEL_BY_MENU = new Map(Object.entries(MENU_LABELS));

const SHAPE_BY_MENU = new Map(
  Object.entries(MENUS_BY_SHAPE).flatMap(([shape, menus]) =>
    menus.map((menu): [string, string] => [menu, shape]),
  ),
);

/** The text of a classic block, for example `if %b then`. */
export function classicSpec(opCode: string): string | undefined {
  return CLASSIC_SPECS.get(opCode);
}

/** The color of a classic block, or `undefined` when the block is not a classic one. */
export function classicColor(opCode: string, type: string, theme: ColorTheme): string | undefined {
  const color = classicBaseColor(opCode, type);
  return color && BLOCK_COLORS[color][theme];
}

function classicBaseColor(opCode: string, type: string): BlockColor | undefined {
  if (type === "h") return HEADER_COLOR;
  if (opCode === "getVar") return VARIABLE_COLOR_BY_TYPE.get(type) ?? VARIABLE_COLOR;
  if (opCode === "getResStr") return TEXT_RESOURCE_COLOR;
  return CLASSIC_COLORS.get(opCode);
}

/**
 * A block that Sketchware Pro added. Four of them are classic blocks as well (`viewOnClick`,
 * `addSourceDirectly`, `stringReplaceFirst` and `stringReplaceAll`): for these the classic text and
 * color count, and only the Java code is taken from here.
 */
export function extraBlock(opCode: string): ExtraBlock | undefined {
  return EXTRA_BLOCK_BY_NAME.get(opCode);
}

/** The name in front of a menu value, for example `View` for `%m.view`. */
export function menuLabel(menu: string): string {
  return LABEL_BY_MENU.get(menu) ?? menu;
}

/** The shape of the block for a value of a menu, for example `l` for `listStr`. */
export function menuBlockType(menu: string): string {
  return SHAPE_BY_MENU.get(menu) ?? "v";
}
