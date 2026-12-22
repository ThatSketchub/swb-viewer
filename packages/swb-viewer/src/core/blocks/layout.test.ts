import { describe, expect, it } from "vitest";
import {
  argument,
  block,
  list,
  numberBlocks,
  otherBlock,
  variable,
  within,
  type BlockDescription,
} from "../../../test/support/build-swb";
import type { TextMeasurer, TextStyle } from "../text/measure";
import type { Block } from "../types";
import { layoutScript, type LayoutContext, type PlacedBlock, type ScriptHeader } from "./layout";
import { shapePaths } from "./shapes";

/**
 * Every letter is half as wide as the text is high: 5 for the words of a block, 4.5 for a value and
 * 4 for the name in front of a menu value.
 */
const measurer: TextMeasurer = {
  advance: (text, style) => (text.length * style.size) / 2,
  ink: (text, style) => (text.length * style.size) / 2,
};

const context: LayoutContext = {
  measurer,
  appearanceOf: (saved) => ({
    spec: saved.spec,
    elseLabel: saved.opCode === "ifElse" ? "else" : "",
    color: "#336699",
  }),
  menuLabel: (menu) => (menu === "textview" ? "TextView" : menu.startsWith("x") ? menu : ""),
};

const layout = (script: BlockDescription[], header: ScriptHeader | null = null) =>
  layoutScript(numberBlocks(script), header, context);

/** `<id> <opCode>: <x>,<y> <width>x<height>` for each block, in the order of drawing. */
function places(blocks: PlacedBlock[]): string[] {
  return blocks.map(
    ({ id, block: saved, x, y, width, height }) =>
      `${id}${saved ? ` ${saved.opCode}` : ""}: ${x},${y} ${width}x${height}`,
  );
}

/** Changes how the blocks are linked, as in a damaged file. */
function relink(blocks: Block[], changes: Record<string, Partial<Block>>): Block[] {
  return blocks.map((saved) => ({ ...saved, ...changes[saved.id] }));
}

/** The baseline of a word in a row that starts at 0. */
const WORD = 10.926;
const VALUE = 10.533;
const MENU = 10.141;

/** 3 + 10 letters of 5 + 4 = 57 wide, 20 high and a notch of 3. */
const openDrawer = block("openDrawer");
/** "Finish" is at 3 and "Activity" at 37, so 81 wide. Nothing connects below it. */
const finish = block("finishActivity");
/** 8 + 4 letters of 5 + 4 + 5 = 37 wide, 18 high. */
const isTrue = block("true");

describe("a list of blocks", () => {
  it("connects each block to the one above it", () => {
    const { width, height, blocks } = layout([openDrawer, openDrawer, finish]);
    expect(places(blocks)).toEqual([
      "10 openDrawer: 0,0 57x23",
      "11 openDrawer: 0,20 57x23",
      "12 finishActivity: 0,40 81x20",
    ]);
    expect([width, height]).toEqual([81, 60]);
    expect(blocks.map((placed) => placed.shape)).toEqual(["statement", "statement", "cap"]);
  });

  it("puts the words of a block next to each other", () => {
    const [placed] = layout([finish]).blocks;
    expect(placed!.labels).toMatchObject([
      { text: "Finish", x: 3, width: 30, size: 10, isBold: true, isCentered: false },
      { text: "Activity", x: 37, width: 40 },
    ]);
    expect(placed!.labels[0]!.y).toBeCloseTo(4 + WORD, 3);
    expect(placed!.color).toBe("#336699");
    expect(placed!.outline).toBe(shapePaths("cap", 81, 20, 0, 0).outline);
  });

  it("makes a short block at least 50 wide, and a loop at least 90", () => {
    const { blocks } = layout([
      otherBlock({ opCode: "a", type: " ", spec: "a" }),
      within(otherBlock({ opCode: "b", type: "c", spec: "b" }), []),
      otherBlock({ opCode: "c", type: "", spec: "" }),
    ]);
    expect(blocks.map((placed) => placed.width)).toEqual([50, 90, 50]);
  });

  it("is empty when there are no blocks", () => {
    expect(layout([])).toEqual({ width: 0, height: 0, blocks: [] });
  });
});

describe("the block at the top of a script", () => {
  it("stands above the first block", () => {
    const header: ScriptHeader = { spec: "When save clicked", color: "#cc9933", arguments: [] };
    const { width, height, blocks } = layout([openDrawer], header);
    // The words are 20, 20 and 35 wide: 3 + 24 + 24 + 39 = 90.
    expect(places(blocks)).toEqual(["header: 0,0 90x27", "10 openDrawer: 0,24 57x23"]);
    expect([width, height]).toEqual([90, 47]);
    expect(blocks[0]).toMatchObject({ block: null, shape: "header", color: "#cc9933" });
    expect(blocks[0]!.labels[0]!.y).toBeCloseTo(8 + WORD, 3);
  });

  it("is at least 90 wide", () => {
    const { width } = layout([], { spec: "Go", color: "#cc9933", arguments: [] });
    expect(width).toBe(90);
  });

  it("holds the values that the event hands over", () => {
    const [position] = numberBlocks([argument("position", "number")]);
    const { blocks } = layout([], {
      spec: "When list %d.position %s.text",
      color: "#cc9933",
      arguments: [position!, null],
    });
    // The value is 4 + 40 + 4 = 48 wide. It makes the header 4 higher: 8 + 14 + 4 + 2 + 3.
    // The empty place after it is 2 + 20 = 22 wide, so the header is 51 + 48 + 4 + 22 + 4 = 129.
    expect(places(blocks)).toEqual(["header: 0,0 129x31", "header:0 getArg: 51,8 48x18"]);
    expect(blocks[0]!.fields).toMatchObject([{ index: 1, type: "s", name: "text", x: 103, y: 10 }]);
  });
});

describe("the values in a block", () => {
  it("have a field that is as wide as the text", () => {
    const [placed] = layout([block("setText", "title", "Good morning")]).blocks;
    const [menu, text] = placed!.fields;
    // The menu: "TextView : " is 44 wide, with 2 on both sides. "title" is 22.5, with 4 around it.
    // The triangle needs 15 more.
    expect(menu).toMatchObject({ index: 0, type: "m", name: "textview", value: "title" });
    expect(menu).toMatchObject({ x: 3, y: 4, width: 48 + 26.5 + 15, height: 14 });
    expect(menu!.texts).toMatchObject([
      { text: "TextView : ", x: 2, width: 44, size: 8, isBold: true, isCentered: false },
      { text: "title", x: 48 + 13.25, width: 22.5, size: 9, isBold: false, isCentered: true },
    ]);
    expect(menu!.texts[0]!.y).toBeCloseTo(MENU, 3);
    expect(menu!.texts[1]!.y).toBeCloseTo(VALUE, 3);
    expect(menu!.arrow).not.toBe("");

    // "setText" is at 3 + 89.5 + 4 and 35 wide. "Good morning" is 12 letters of 4.5 = 54.
    expect(placed!.labels).toMatchObject([{ text: "setText", x: 96.5 }]);
    expect(text).toMatchObject({ index: 1, type: "s", x: 135.5, width: 2 + 54 + 4, arrow: "" });
    expect(placed!.width).toBe(135.5 + 60 + 4);
  });

  it("have the colors of the app", () => {
    const spec = "set %b %d %s %m.textview";
    const [placed] = layout([
      otherBlock({ opCode: "a", type: " ", spec }, "", "5", "moss", "title"),
    ]).blocks;
    const dark = "rgba(0,0,0,.9412)";
    expect(placed!.fields.map(({ type, color }) => [type, color])).toEqual([
      ["b", "rgba(0,0,0,.3137)"],
      ["d", "#f5f5f5"],
      ["s", "#ffffff"],
      ["m", "rgba(0,0,0,.1882)"],
    ]);
    expect(placed!.labels.map(({ text, color }) => [text, color])).toEqual([["set", "#ffffff"]]);
    const texts = placed!.fields.flatMap((field) => field.texts);
    expect(texts.map(({ text, color }) => [text, color])).toEqual([
      ["5", dark],
      ["moss", dark],
      ["TextView : ", "#ffffff"],
      ["title", "rgba(255,255,255,.9412)"],
    ]);
  });

  it("are measured in the same way as they are drawn", () => {
    const measured = new Map<string, TextStyle>();
    const ink: TextMeasurer["ink"] = (text, style) => {
      measured.set(text, style);
      return measurer.ink(text, style);
    };
    const script = numberBlocks([block("setText", "title", "moss")]);
    const { blocks } = layoutScript(script, null, { ...context, measurer: { ...measurer, ink } });
    const drawn = [...blocks[0]!.labels, ...blocks[0]!.fields.flatMap((field) => field.texts)];
    expect(drawn.map(({ text }) => text)).toEqual(["setText", "TextView : ", "title", "moss"]);
    for (const { text, size, isBold } of drawn) {
      expect(measured.get(text)).toMatchObject({ size });
      expect(measured.get(text)!.weight ?? 400).toBe(isBold ? 700 : 400);
    }
  });

  it("have a field of a fixed size when they are short or empty", () => {
    const spec = "%s %d %b %m.unknown";
    const [placed] = layout([
      otherBlock({ opCode: "a", type: " ", spec }, "a", "", "true", ""),
    ]).blocks;
    // 2 and 20 for a text and a number, 2 and 25 for a boolean. The menu has no name in front, but
    // still the space around it: 4 + 20 + 15.
    expect(placed!.fields.map((field) => [field.x, field.width])).toEqual([
      [3, 22],
      [29, 22],
      [55, 27],
      [86, 39],
    ]);
    expect(placed!.fields.map((field) => field.texts.length)).toEqual([1, 0, 0, 0]);
    expect(placed!.fields[2]!.value).toBe("true");
  });

  it("start at the left edge when the spaces around them do not fit", () => {
    // Spaces at the ends move the cursor, but nobody sees them.
    const ink: TextMeasurer["ink"] = (text, style) => measurer.ink(text.trim(), style);
    const textOf = (value: string) => {
      const script = numberBlocks([block("doToast", value)]);
      const { blocks } = layoutScript(script, null, { ...context, measurer: { ...measurer, ink } });
      return blocks[0]!.fields[0]!.texts[0];
    };
    expect(textOf("  a")).toMatchObject({ x: 2 + 10, isCentered: true });
    expect(textOf(`${" ".repeat(12)}a`)).toMatchObject({ x: 2, isCentered: false });
  });

  it("have a little more room for the end of a line than for a space", () => {
    const widthOf = (value: string) =>
      layout([block("addSourceDirectly", value)]).blocks[0]!.fields[0]!.width;
    expect(widthOf("first();\nsecond();") - widthOf("first(); second();")).toBeCloseTo(1 / 3, 6);
    // Windows also ends a line with a second letter. It has room in the field, but is not drawn.
    expect(widthOf("first();\r\nsecond();") - widthOf("first();  second();")).toBeCloseTo(1 / 3, 6);
    expect(widthOf("first();\n")).toBe(widthOf("first(); "));
  });

  it("are shown on one line and cut off when they are long, but kept whole", () => {
    const code = `first();\r\nsecond();\n${"x".repeat(300)}`;
    const [placed] = layout([block("addSourceDirectly", code)]).blocks;
    const [field] = placed!.fields;
    expect(field!.value).toBe(code);
    expect(field!.texts[0]!.text).toBe(`first(); second(); ${"x".repeat(180)}…`);

    const short = layoutScript(numberBlocks([block("doToast", "abcdef")]), null, {
      ...context,
      maxValueLength: 3,
    });
    expect(short.blocks[0]!.fields[0]!.texts[0]!.text).toBe("abc…");
  });

  it("have room for the marks of letters that turn the reading direction", () => {
    const value = "a\u202eb";
    const [placed] = layout([
      otherBlock({ opCode: "a", type: " ", spec: "\u2066go %s %m.x\u202e" }, value, ""),
    ]).blocks;
    expect(placed!.labels[0]!.text).toBe("[U+2066]go");
    const [text, menu] = placed!.fields;
    // 10 letters of 5 and 4 after them, then 10 letters of 4.5 with 4 and 2 around them.
    expect(text).toMatchObject({ value, x: 3 + 50 + 4, width: 2 + 45 + 4 });
    expect(text!.texts[0]!.text).toBe("a[U+202E]b");
    expect(menu!.texts[0]!.text).toBe("x[U+202E] : ");
  });

  it("are empty fields when the block has too few of them", () => {
    const saved = numberBlocks([block("setText", "title", "Hello")]);
    const { blocks } = layoutScript([{ ...saved[0]!, parameters: [] }], null, context);
    expect(blocks[0]!.fields.map((field) => [field.type, field.value])).toEqual([
      ["m", ""],
      ["s", ""],
    ]);
  });
});

describe("blocks inside the text of another block", () => {
  it("make the block higher for every level", () => {
    const condition = block(">", variable("count", "number"), 1);
    const { blocks } = layout([within(block("if", condition), [])]);
    // count: 4 + 25 + 4 = 33 wide, 18 high.
    // count > 1: 8 + (33 + 4) + (5 + 4) + (22 + 4) + 5 = 85 wide, 22 high.
    // if ... then: 3 + (10 + 4) + (85 + 4) + (20 + 4) = 130 wide, 28 high above the empty space.
    expect(places(blocks)).toEqual([
      "10 if: 0,0 130x55",
      "11 >: 17,4 85x22",
      "12 getVar: 25,6 33x18",
    ]);
    // The words stay in the middle: 2 lower for every level.
    expect(blocks[0]!.labels.map((word) => word.x)).toEqual([3, 106]);
    expect(blocks[0]!.labels[0]!.y).toBeCloseTo(8 + WORD, 3);
    expect(blocks[1]!.labels[0]!.y).toBeCloseTo(4 + WORD, 3);
    expect(blocks[1]!.fields).toMatchObject([{ index: 1, x: 54, y: 4, value: "1" }]);
  });

  it("are in the middle of a block that is higher because of its other values", () => {
    const { blocks } = layout([within(block("if", block("&&", isTrue, block("not", isTrue))), [])]);
    // not true: 8 + 19 + 41 + 5 = 73. true and not true: 8 + 41 + 19 + 77 + 5 = 150, 26 high.
    expect(places(blocks)).toEqual([
      "10 if: 0,0 195x59",
      "11 &&: 17,4 150x26",
      "12 true: 25,8 37x18",
      "13 not: 85,6 73x22",
      "14 true: 112,8 37x18",
    ]);
  });

  it("have the shape of their type", () => {
    const spec = "%b %d %s %m.list %m.map";
    const { blocks } = layout([
      otherBlock(
        { opCode: "a", type: " ", spec },
        variable("on", "boolean"),
        variable("count", "number"),
        variable("name", "text"),
        list("plants", "map"),
        variable("plant", "map"),
      ),
    ]);
    expect(blocks.slice(1).map((placed) => [placed.shape, placed.width])).toEqual([
      ["boolean", 30 + 5],
      ["number", 33],
      // 3 + 20 + 4 = 27, but a text is at least 30 wide.
      ["rectangle", 30],
      // The name of the type stands in front: "List Map : plants" is 17 letters.
      ["rectangle", 3 + 85 + 4],
      ["rectangle", 3 + 55 + 4],
    ]);
    expect(blocks[4]!.labels).toMatchObject([{ text: "List Map : plants" }]);
    expect(blocks[5]!.labels).toMatchObject([{ text: "Map : plant" }]);
  });

  it("show only the name of a component, and not the type behind it", () => {
    const calendar = { opCode: "getVar", type: "p", typeName: "Calendar.now", spec: "today" };
    const handedOver = { ...calendar, opCode: "getArg" };
    const plain = { opCode: "a", type: "s", typeName: "Calendar", spec: "today" };
    const { blocks } = layout([
      otherBlock(
        { opCode: "b", type: " ", spec: "%m.calendar %m.calendar %s" },
        otherBlock(calendar),
        otherBlock(handedOver),
        otherBlock(plain),
      ),
    ]);
    expect(blocks[1]!.labels[0]!.text).toBe("Calendar : today");
    expect(blocks[2]!.labels[0]!.text).toBe("Calendar : today");
    expect(blocks[3]!.labels[0]!.text).toBe("today");
  });
});

describe("loops and conditions", () => {
  // "if", "true" and "then" are 82 wide, so the smallest width of 90 counts. The value makes the
  // upper part 24 high.
  const ifTrue = block("if", isTrue);
  const ifElseTrue = block("ifElse", isTrue);

  it("hold the blocks inside them", () => {
    const { height, blocks } = layout([within(ifTrue, [openDrawer, openDrawer]), openDrawer]);
    // The blocks inside are 23 + 20 = 43 high, so the loop is 24 + 43 - 3 + 15 + 3 = 82.
    expect(places(blocks)).toEqual([
      "10 if: 0,0 90x82",
      "11 true: 17,4 37x18",
      "12 openDrawer: 15,24 57x23",
      "13 openDrawer: 15,44 57x23",
      "14 openDrawer: 0,79 57x23",
    ]);
    expect(height).toBe(102);
  });

  it("keep a small space when they are empty", () => {
    const { blocks } = layout([within(ifTrue, []), within(ifElseTrue, []), openDrawer]);
    expect(places(blocks)).toEqual([
      "10 if: 0,0 90x51",
      "11 true: 17,4 37x18",
      "12 ifElse: 0,48 90x75",
      "13 true: 17,52 37x18",
      "14 openDrawer: 0,120 57x23",
    ]);
  });

  it("have a second part with its own word", () => {
    const { blocks } = layout([within(ifElseTrue, [openDrawer], [openDrawer, finish])]);
    // The first part is 23 high, so the bar with the word is from 44 to 59 and the second part
    // starts there. That part is 20 + 20 high, and 3 more because nothing connects below it.
    expect(places(blocks)).toEqual([
      "10 ifElse: 0,0 90x117",
      "11 true: 17,4 37x18",
      "12 openDrawer: 15,24 57x23",
      "13 openDrawer: 15,59 57x23",
      "14 finishActivity: 15,79 81x20",
    ]);
    const word = blocks[0]!.labels.at(-1)!;
    expect(word).toMatchObject({ text: "else", x: 3 });
    expect(word.y).toBeCloseTo(44 + WORD, 3);
  });

  it("can be inside each other", () => {
    const { width, height, blocks } = layout([
      within(ifTrue, [within(ifTrue, [within(ifTrue, [finish])]), openDrawer]),
    ]);
    // From the inside: 24 + 20 + 15 = 59, then 24 + 59 + 15 = 98. The outer one has 98 + 20 inside
    // it, so it is 24 + 118 + 15 = 157 high.
    expect(places(blocks)).toEqual([
      "10 if: 0,0 90x157",
      "11 true: 17,4 37x18",
      "12 if: 15,24 90x98",
      "13 true: 32,28 37x18",
      "14 if: 30,48 90x59",
      "15 true: 47,52 37x18",
      "16 finishActivity: 45,72 81x20",
      "17 openDrawer: 15,119 57x23",
    ]);
    expect([width, height]).toEqual([126, 157]);
  });

  it("only hold blocks when their shape has room for them", () => {
    const saved = numberBlocks([openDrawer, openDrawer]);
    const { blocks } = layoutScript(
      relink(saved, { 10: { nextBlock: -1, subStack1: 11 } }),
      null,
      context,
    );
    expect(places(blocks)).toEqual(["10 openDrawer: 0,0 57x23"]);
  });
});

describe("a damaged script", () => {
  const loop = within(block("forever"), [openDrawer, openDrawer]);

  it("shows a block once when it is inside itself", () => {
    const saved = numberBlocks([loop]);
    const circles: Record<string, Partial<Block>>[] = [
      { 11: { nextBlock: 10 } },
      { 12: { nextBlock: 11 } },
      { 12: { nextBlock: 12 } },
      { 10: { subStack1: 11, nextBlock: 11 } },
      { 10: { subStack1: 11, nextBlock: 10 } },
    ];
    for (const changes of circles) {
      const ids = layoutScript(relink(saved, changes), null, context).blocks.map(({ id }) => id);
      expect(new Set(ids).size, JSON.stringify(changes)).toBe(ids.length);
    }
    const inItself = relink(saved, { 10: { subStack1: 10 } });
    expect(places(layoutScript(inItself, null, context).blocks)).toEqual(["10 forever: 0,0 90x47"]);
  });

  it("leaves an empty field for a value that is missing, is used twice or holds itself", () => {
    const saved = numberBlocks([within(block("if", block("not", isTrue)), [])]);
    for (const value of ["@99", "@", "@10", "@11"]) {
      const changed = relink(saved, { 11: { parameters: [value] } });
      const { blocks } = layoutScript(changed, null, context);
      expect(
        blocks.map(({ id }) => id),
        value,
      ).toEqual(["10", "11"]);
      expect(blocks[1]!.fields, value).toMatchObject([{ type: "b", value: "", width: 27 }]);
    }
  });

  it("ends at a block that is missing", () => {
    const changed = relink(numberBlocks([openDrawer, openDrawer]), { 10: { nextBlock: 99 } });
    expect(places(layoutScript(changed, null, context).blocks)).toEqual([
      "10 openDrawer: 0,0 57x23",
    ]);
  });

  it("starts with the first block of the file, whatever its number is", () => {
    const [first, second] = numberBlocks([openDrawer, finish]);
    const { blocks } = layoutScript([second!, first!], null, context);
    expect(places(blocks)).toEqual(["11 finishActivity: 0,0 81x20"]);
  });

  it("takes the first of two blocks with the same number", () => {
    const [first, second] = numberBlocks([openDrawer, finish]);
    const { blocks } = layoutScript([first!, second!, { ...first!, id: "11" }], null, context);
    expect(blocks.map((placed) => placed.block)).toEqual([first, second]);
  });

  it("can be very long", () => {
    const script = Array.from({ length: 20_000 }, () => openDrawer);
    expect(layout(script).height).toBe(20_000 * 20 + 3);
  });

  it("can have very many values inside each other", () => {
    const saved = Array.from({ length: 20_000 }, (_, index): Block => {
      const [not] = numberBlocks([block("not", "")]);
      return { ...not!, id: String(index), parameters: [`@${index + 1}`] };
    });
    expect(layoutScript(saved, null, context).blocks.length).toBeGreaterThan(0);
  });

  it("can have very many loops inside each other", () => {
    const saved = Array.from({ length: 20_000 }, (_, index): Block => {
      const [forever] = numberBlocks([block("forever")]);
      return { ...forever!, id: String(index), subStack1: index + 1 };
    });
    expect(layoutScript(saved, null, context).blocks.length).toBeGreaterThan(0);
  });
});
