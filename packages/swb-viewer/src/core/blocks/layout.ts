/**
 * Works out where every block of a script goes, in the same way as the editor in Sketchware Pro.
 * All sizes are in dp.
 */
import { markDirectionLetters } from "../text/direction";
import type { TextMeasurer, TextStyle } from "../text/measure";
import type { Block } from "../types";
import {
  ARM_INDENT,
  barsOf,
  connectsBelow,
  EMPTY_STACK,
  menuArrow,
  NOTCH_DEPTH,
  shapePaths,
  type BlockShape,
  type ShapePaths,
} from "./shapes";
import { splitSpec, type SpecToken } from "./spec";

/** How a block looks, apart from its values. */
export interface BlockAppearance {
  spec: string;
  /** The text between the two halves of an `e` block. */
  elseLabel: string;
  /** A CSS color. */
  color: string;
}

/** What `layoutScript` needs to know besides the blocks. */
export interface LayoutContext {
  measurer: TextMeasurer;
  appearanceOf(block: Block): BlockAppearance;
  /** The name in front of a menu value, for example `View` for `%m.view`. */
  menuLabel(menu: string): string;
  /** Longer values are cut off, because some hold pages of code. */
  maxValueLength?: number;
}

/** The block at the top of a script. */
export interface ScriptHeader {
  spec: string;
  color: string;
  /** One entry per value in the text. `null` leaves the place empty. */
  arguments: readonly (Block | null)[];
}

/** A script with a place for each of its blocks. */
export interface ScriptLayout {
  width: number;
  height: number;
  /** In the order that they have to be drawn. */
  blocks: PlacedBlock[];
}

/** One line of text. */
export interface PlacedText {
  text: string;
  /** The left edge, or the middle when `isCentered`. */
  x: number;
  /** The baseline. */
  y: number;
  /** How wide the text is on a phone. A browser draws most texts a little narrower or wider. */
  width: number;
  size: number;
  isBold: boolean;
  isCentered: boolean;
  color: string;
}

/** A value that is written in a block, or an empty place for one. */
export interface PlacedField extends ShapePaths {
  /** Which value of the block this is, starting at 0. */
  index: number;
  type: "b" | "d" | "s" | "m";
  /** What the block text calls it, for example `view` or `inputOnly`. */
  name: string;
  /** Relative to the block. */
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  /** The whole value, also when `texts` shows only the start of it. */
  value: string;
  texts: PlacedText[];
  /** The triangle of a menu, or an empty string. */
  arrow: string;
}

/** A block with its place in the script. */
export interface PlacedBlock extends ShapePaths {
  /** The id in the script. The header is `header`, and its values are `header:0`, `header:1`… */
  id: string;
  /** `null` for the header itself. */
  block: Block | null;
  shape: BlockShape;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  /** Relative to the block. */
  labels: PlacedText[];
  /** Values that are not blocks. */
  fields: PlacedField[];
}

/** The id of the block at the top of a script. */
export const HEADER_ID = "header";

/** The height of a line of text, and of every value field. */
const CONTENT_HEIGHT = 14;
/** The space after each word and value. */
const GAP = 4;
/** How much higher a block gets, above and below, for every level of blocks inside it. */
const NESTING_PADDING = 2;
const BOTTOM_PADDING = 2;

const LABEL: TextStyle = { size: 10, weight: 700 };
const VALUE: TextStyle = { size: 9 };
const MENU_LABEL: TextStyle = { size: 8, weight: 700 };

const FIELD_COLORS = {
  b: "rgba(0,0,0,.3137)",
  d: "#f5f5f5",
  s: "#ffffff",
  m: "rgba(0,0,0,.1882)",
} as const;
const FIELD_SHAPES = { b: "boolean", d: "number", s: "rectangle", m: "menu" } as const;
const DARK_TEXT = "rgba(0,0,0,.9412)";
const LIGHT_TEXT = "rgba(255,255,255,.9412)";

/** The space that a menu has for its triangle. */
const MENU_ARROW_WIDTH = 15;
const MIN_FIELD_WIDTH = 20;
const BOOLEAN_FIELD_WIDTH = 25;
const FIELD_PADDING = 2;
const DEFAULT_MAX_VALUE_LENGTH = 200;
/** A field has this much more room for the end of a line than for a space. Both look the same. */
const LINE_BREAK_EXTRA = 1 / 3;
/** Blocks further inside than this are left out. In real projects the deepest is below 60. */
const MAX_DEPTH = 400;

interface TypeMetrics {
  shape: BlockShape;
  left: number;
  right: number;
  top: number;
  minWidth: number;
}

function metricsOf(type: string): TypeMetrics {
  const value = { left: 3, right: 0, top: 2, minWidth: 30 };
  switch (type) {
    case " ":
    case "":
      return { shape: "statement", left: 3, right: 0, top: 4, minWidth: 50 };
    case "f":
      return { shape: "cap", left: 3, right: 0, top: 4, minWidth: 50 };
    case "c":
      return { shape: "loop", left: 3, right: 0, top: 4, minWidth: 90 };
    case "e":
      return { shape: "ifElse", left: 3, right: 0, top: 4, minWidth: 90 };
    case "h":
      return { shape: "header", left: 3, right: 0, top: 8, minWidth: 90 };
    case "b":
      return { ...value, shape: "boolean", left: 8, right: 5 };
    case "d":
      return { ...value, shape: "number", left: 4 };
    case "n":
      return { ...value, shape: "number", minWidth: 0 };
    case "s":
    case "a":
      return { ...value, shape: "rectangle" };
    default:
      // Lists, views and components are rectangles without a smallest width.
      return { ...value, shape: "rectangle", minWidth: 0 };
  }
}

/** Where the baseline of a single line of Roboto is when it is centered in a row of `height`. */
function centeredBaseline(size: number, height: number): number {
  const ascent = 1.0561523 * size;
  const descent = 0.2709961 * size;
  return Math.max(0, (height - ascent - descent) / 2) + ascent;
}

/** A block with its size, before it has a place. */
interface MeasuredBlock {
  id: string;
  block: Block | null;
  metrics: TypeMetrics;
  color: string;
  elseLabel: string;
  items: MeasuredItem[];
  /** How many levels of blocks there are inside the text of this one. */
  nesting: number;
  width: number;
  /** The height of the bar with the text. */
  top: number;
  /** The blocks inside a loop, and the ones in its second part. */
  stack1: MeasuredStack;
  stack2: MeasuredStack;
}

/** Blocks below each other. */
interface MeasuredStack {
  blocks: MeasuredBlock[];
  /** At least the height of an empty space, unless the block cannot hold others at all. */
  height: number;
}

const NO_STACK: MeasuredStack = { blocks: [], height: 0 };

type MeasuredItem =
  | { kind: "label"; text: string; x: number }
  | { kind: "field"; field: PlacedField; x: number }
  | { kind: "block"; child: MeasuredBlock; x: number };

/** Gives every block of a script its size and its place. */
export function layoutScript(
  blocks: readonly Block[],
  header: ScriptHeader | null,
  context: LayoutContext,
): ScriptLayout {
  return new ScriptLayouter(blocks, context).run(header);
}

class ScriptLayouter {
  readonly #byId = new Map<string, Block>();
  readonly #first: Block | undefined;
  readonly #context: LayoutContext;
  readonly #placed: PlacedBlock[] = [];
  /** A damaged file could have a block inside itself. Every block is drawn once. */
  readonly #used = new Set<string>();

  constructor(blocks: readonly Block[], context: LayoutContext) {
    for (const block of blocks) if (!this.#byId.has(block.id)) this.#byId.set(block.id, block);
    this.#first = blocks[0];
    this.#context = context;
  }

  run(header: ScriptHeader | null): ScriptLayout {
    let y = 0;
    if (header) {
      const measured = this.#measureHeader(header);
      this.#place(measured, 0, 0);
      y = measured.top;
    }
    if (this.#first) this.#placeStack(this.#measureStack(this.#first.id), 0, y);

    let width = 0;
    let height = 0;
    for (const block of this.#placed) {
      width = Math.max(width, block.x + block.width);
      height = Math.max(height, block.y + block.height);
    }
    return { width, height, blocks: this.#placed };
  }

  #take(id: string): Block | null {
    const block = this.#byId.get(id);
    if (!block || this.#used.has(id)) return null;
    this.#used.add(id);
    return block;
  }

  // -------------------------------------------------------------------------------------------
  // Sizes

  /** `depth` counts the blocks that the stack is inside of. */
  #measureStack(firstId: string | null, depth = 0): MeasuredStack {
    const blocks: MeasuredBlock[] = [];
    let height = 0;
    let id = depth <= MAX_DEPTH ? firstId : null;
    while (id !== null) {
      const block = this.#take(id);
      if (!block) break;
      const measured = this.#measureBlock(block);
      const { shape } = measured.metrics;
      if (shape === "loop" || shape === "ifElse") {
        measured.stack1 = this.#measureStack(idOf(block.subStack1), depth + 1);
      }
      if (shape === "ifElse") {
        measured.stack2 = this.#measureStack(idOf(block.subStack2), depth + 1);
        // A block without a notch below leaves a gap here, but not in the first part.
        if (endsWithCap(measured.stack2)) measured.stack2.height += NOTCH_DEPTH;
      }
      if (blocks.length > 0) height -= NOTCH_DEPTH;
      height += heightOf(measured);
      blocks.push(measured);
      id = idOf(block.nextBlock);
    }
    return { blocks, height: Math.max(height, EMPTY_STACK) };
  }

  #measureHeader(header: ScriptHeader): MeasuredBlock {
    let index = 0;
    const argument = (token: SpecToken & { kind: "field" }) => {
      const block = header.arguments[index];
      const id = `${HEADER_ID}:${index++}`;
      return block ? this.#measureBlock(block, 0, id) : this.#measureField(token, index - 1, "");
    };
    return this.#measure(HEADER_ID, null, "h", header.spec, header.color, "", argument);
  }

  /** `depth` counts the blocks around this one that have it as a value. */
  #measureBlock(block: Block, depth = 0, id = block.id): MeasuredBlock {
    const { spec, elseLabel, color } = this.#context.appearanceOf(block);
    let index = 0;
    const argument = (token: SpecToken & { kind: "field" }) => {
      const value = block.parameters[index++] ?? "";
      if (value.startsWith("@")) {
        const child = depth < MAX_DEPTH ? this.#take(value.slice(1)) : null;
        if (child) return this.#measureBlock(child, depth + 1);
        return this.#measureField(token, index - 1, "");
      }
      return this.#measureField(token, index - 1, value);
    };
    return this.#measure(id, block, block.type, spec, color, elseLabel, argument);
  }

  #measure(
    id: string,
    block: Block | null,
    type: string,
    spec: string,
    color: string,
    elseLabel: string,
    argument: (token: SpecToken & { kind: "field" }) => MeasuredBlock | PlacedField,
  ): MeasuredBlock {
    const metrics = metricsOf(type);
    const items: MeasuredItem[] = [];
    let nesting = 0;
    let x = metrics.left;
    for (const token of splitSpec(spec)) {
      if (token.kind === "label") {
        const text = this.#labelText(token.text, block);
        items.push({ kind: "label", text, x });
        x += this.#context.measurer.ink(text, LABEL) + GAP;
        continue;
      }
      const value = argument(token);
      if ("metrics" in value) {
        nesting = Math.max(nesting, value.nesting + 1);
        items.push({ kind: "block", child: value, x });
      } else {
        items.push({ kind: "field", field: value, x });
      }
      x += value.width + GAP;
    }

    return {
      id,
      block,
      metrics,
      color,
      elseLabel,
      items,
      nesting,
      width: metrics.right + Math.max(x, metrics.minWidth),
      top: metrics.top + CONTENT_HEIGHT + nesting * NESTING_PADDING * 2 + BOTTOM_PADDING,
      stack1: NO_STACK,
      stack2: NO_STACK,
    };
  }

  /** A variable shows its type in front of its name when the shape does not tell the type. */
  #labelText(word: string, block: Block | null): string {
    const text = markDirectionLetters(word);
    if (block?.opCode !== "getVar" && block?.opCode !== "getArg") return text;
    const dot = block.typeName.indexOf(".");
    const typeName = dot > 0 ? block.typeName.slice(0, dot) : block.typeName;
    return typeName === "" ? text : `${typeName} : ${text}`;
  }

  #measureField(token: SpecToken & { kind: "field" }, index: number, value: string): PlacedField {
    const { measurer, menuLabel, maxValueLength = DEFAULT_MAX_VALUE_LENGTH } = this.#context;
    const { type } = token;
    const texts: PlacedText[] = [];

    let left = FIELD_PADDING;
    if (type === "m") {
      const dot = token.name.indexOf(".");
      const menu = dot > 0 ? token.name.slice(0, dot) : token.name;
      const label = markDirectionLetters(menuLabel(menu));
      const text = label === "" ? "" : `${label} : `;
      if (text !== "") {
        texts.push({
          text,
          x: FIELD_PADDING,
          y: centeredBaseline(MENU_LABEL.size, CONTENT_HEIGHT),
          width: measurer.advance(text, MENU_LABEL),
          size: MENU_LABEL.size,
          isBold: true,
          isCentered: false,
          color: "#ffffff",
        });
      }
      left = measurer.ink(text, MENU_LABEL) + FIELD_PADDING * 2;
    }

    let content = type === "b" ? BOOLEAN_FIELD_WIDTH : MIN_FIELD_WIDTH;
    if (type !== "b" && value !== "") {
      const isLong = value.length > maxValueLength;
      const start = markDirectionLetters(isLong ? `${value.slice(0, maxValueLength)}…` : value);
      content = Math.max(content, this.#widthOfValue(start) + GAP);
      const shown = start.replace(/\r/g, "").replace(/\n/g, " ");
      const width = measurer.advance(shown, VALUE);
      // Spaces at the ends do not make a field wider. When they do not fit, Android shows the start.
      const isCentered = width <= content;
      texts.push({
        text: shown,
        x: isCentered ? left + content / 2 : left,
        y: centeredBaseline(VALUE.size, CONTENT_HEIGHT),
        width,
        size: VALUE.size,
        isBold: false,
        isCentered,
        color: type === "m" ? LIGHT_TEXT : DARK_TEXT,
      });
    }

    const width = left + content + (type === "m" ? MENU_ARROW_WIDTH : 0);
    return {
      index,
      type,
      name: token.name,
      x: 0,
      y: 0,
      width,
      height: CONTENT_HEIGHT,
      color: FIELD_COLORS[type],
      value,
      texts,
      arrow: type === "m" ? menuArrow(width) : "",
      outline: shapePaths(FIELD_SHAPES[type], width, CONTENT_HEIGHT, 0, 0).outline,
      shadow: "",
      highlight: "",
    };
  }

  #widthOfValue(value: string): number {
    const breaks = value.trim().split("\n").length - 1;
    const spaces = value.replace(/[\r\n\t]/g, " ");
    return this.#context.measurer.ink(spaces, VALUE) + breaks * LINE_BREAK_EXTRA;
  }

  // -------------------------------------------------------------------------------------------
  // Places

  #placeStack(stack: MeasuredStack, x: number, y: number): void {
    for (const measured of stack.blocks) {
      this.#place(measured, x, y);
      y += heightOf(measured) - NOTCH_DEPTH;
    }
  }

  /** Places a block first, because its values and the blocks inside it lie on top of it. */
  #place(measured: MeasuredBlock, x: number, y: number): void {
    const { id, block, metrics, color, elseLabel, width, top, stack1, stack2 } = measured;
    const { shape } = metrics;
    const [, secondBar] = barsOf(shape, top, stack1.height, stack2.height);
    const { labels, fields } = this.#ownContent(measured);
    if (shape === "ifElse" && secondBar && elseLabel !== "") {
      labels.push(this.#label(markDirectionLetters(elseLabel), metrics.left, secondBar.top));
    }
    this.#placed.push({
      id,
      block,
      shape,
      x,
      y,
      width,
      height: heightOf(measured),
      color,
      labels,
      fields,
      ...shapePaths(shape, width, top, stack1.height, stack2.height),
    });

    this.#placeValues(measured, x, y);
    this.#placeStack(stack1, x + ARM_INDENT, y + top);
    if (secondBar) this.#placeStack(stack2, x + ARM_INDENT, y + secondBar.bottom);
  }

  #placeValues({ items, metrics, nesting }: MeasuredBlock, x: number, y: number): void {
    for (const item of items) {
      if (item.kind !== "block") continue;
      const above = (nesting - item.child.nesting - 1) * NESTING_PADDING;
      this.#place(item.child, x + item.x, y + metrics.top + above);
    }
  }

  /** The words of a block, and its values that are not blocks. */
  #ownContent({ items, metrics, nesting }: MeasuredBlock) {
    const labels: PlacedText[] = [];
    const fields: PlacedField[] = [];
    const y = metrics.top + nesting * NESTING_PADDING;
    for (const item of items) {
      if (item.kind === "label") labels.push(this.#label(item.text, item.x, y));
      if (item.kind === "field") fields.push({ ...item.field, x: item.x, y });
    }
    return { labels, fields };
  }

  #label(text: string, x: number, y: number): PlacedText {
    return {
      text,
      x,
      y: y + centeredBaseline(LABEL.size, CONTENT_HEIGHT),
      width: this.#context.measurer.advance(text, LABEL),
      size: LABEL.size,
      isBold: true,
      isCentered: false,
      color: "#ffffff",
    };
  }
}

/** Links to other blocks are numbers. A negative one leads to no block. */
function idOf(link: number): string | null {
  return link >= 0 ? String(link) : null;
}

/** With the notch that reaches into the next block. */
function heightOf({ metrics, top, stack1, stack2 }: MeasuredBlock): number {
  const lastBar = barsOf(metrics.shape, top, stack1.height, stack2.height).at(-1)!;
  return lastBar.bottom + (connectsBelow(metrics.shape) ? NOTCH_DEPTH : 0);
}

function endsWithCap({ blocks }: MeasuredStack): boolean {
  return blocks.at(-1)?.metrics.shape === "cap";
}
