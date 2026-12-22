import { describe, expect, it } from "vitest";

import { buildProject } from "../../../../test/support/build-project";
import {
  argument,
  block,
  callMoreBlock,
  customBlock,
  moreBlock,
  numberBlocks,
  otherBlock,
  variable,
  within,
  type BlockDescription,
  type SwbDescription,
} from "../../../../test/support/build-swb";
import type { Block } from "../../types";
import { collectAppFacts } from "../facts";
import { createCodeMarks } from "../marks";
import type { GeneratedText } from "../types";
import { blocksToJava } from "./blocks";

const WITH_VIEW_BINDING: SwbDescription = { settings: { enable_viewbinding: "true" } };

function generate(
  blocks: readonly Block[],
  description: SwbDescription = {},
  className = "MainActivity",
): GeneratedText {
  const project = buildProject(description);
  const marks = createCodeMarks();
  const facts = collectAppFacts(project);
  return marks.finish(
    blocksToJava(blocks, { project, facts, className, scriptKey: "test", marks }),
  );
}

function javaOf(script: BlockDescription[], ...rest: [SwbDescription?, string?]): string {
  return generate(numberBlocks(script), ...rest).text;
}

/** The Java code of one typed value. */
function valueInJava(place: string, value: string, ...rest: [SwbDescription?, string?]): string {
  const show = { name: "show", type: " ", spec: `show ${place}`, code: "%s" };
  const description = { ...rest[0], customBlocks: [show] };
  return javaOf([customBlock(show, value)], description, rest[1]);
}

const NO_BLOCK: Omit<Block, "id" | "opCode" | "spec"> = {
  type: " ",
  typeName: "",
  color: 0,
  parameters: [],
  subStack1: -1,
  subStack2: -1,
  nextBlock: -1,
};

/** A block as it is in the file, for scripts that are damaged. */
function savedBlock(id: number, opCode: string, spec: string, rest: Partial<Block> = {}): Block {
  return { ...NO_BLOCK, id: String(id), opCode, spec, ...rest };
}

describe("the blocks of a script", () => {
  it("become statements from top to bottom", () => {
    const script = [
      block("setVarInt", "count", 0),
      block("increaseInt", "count"),
      block("doToast", "Done"),
    ];

    expect(javaOf(script)).toBe(
      'count = 0;\ncount++;\nSketchwareUtil.showMessage(getApplicationContext(), "Done");',
    );
  });

  it("stand between the braces of the block that they are in", () => {
    const script = [
      within(
        block("ifElse", variable("isOpen", "boolean")),
        [within(block("repeat", 3), [block("increaseInt", "count")])],
        [block("decreaseInt", "count")],
      ),
      within(block("forever"), []),
    ];

    expect(javaOf(script)).toBe(
      [
        "if (isOpen) {",
        "for(int _repeat12 = 0; _repeat12 < (int)(3); _repeat12++) {",
        "count++;",
        "}",
        "} else {",
        "count--;",
        "}",
        "while(true) {",
        "",
        "}",
      ].join("\n"),
    );
  });

  it("can be values of other blocks", () => {
    const name = block("stringJoin", "Hello ", block("trim", variable("name", "text")));

    expect(javaOf([block("setText", "title", name)])).toBe(
      'title.setText("Hello ".concat(name.trim()));',
    );
  });

  it("get brackets when another sum or comparison is around them", () => {
    const sum = block("+", 1, block("*", 2, 3));
    const isLarge = block(">", sum, block("mathMin", block("-", 9, 1), 5));

    expect(javaOf([block("setVarBoolean", "isLarge", block("not", isLarge))])).toBe(
      "isLarge = !((1 + (2 * 3)) > Math.min(9 - 1, 5));",
    );
    expect(javaOf([within(block("repeat", sum), [])])).toContain("< (int)((1 + (2 * 3)));");
    expect(javaOf([block("setVarInt", "total", sum)])).toBe("total = 1 + (2 * 3);");
  });

  it("begin with the first one of the list, and the others only count when they are linked", () => {
    const blocks = [
      savedBlock(7, "decreaseInt", "%m.varInt decrease 1", { parameters: ["b"], nextBlock: 3 }),
      savedBlock(5, "increaseInt", "%m.varInt increase 1", { parameters: ["unused"] }),
      savedBlock(3, "increaseInt", "%m.varInt increase 1", { parameters: ["a"] }),
    ];

    expect(generate(blocks).text).toBe("b--;\na++;");
    expect(generate([]).text).toBe("");
  });

  it("are all marked, also inside of each other", () => {
    const script = [
      within(block("if", block("not", block("=", block("+", 1, 2), 3))), [block("break")]),
      block("finishActivity"),
    ];
    const { text, spans } = generate(numberBlocks(script));

    expect(text).toBe("if (!((1 + 2) == 3)) {\nbreak;\n}\nfinish();");
    expect(spans.map(({ id, start, end }) => [id, text.slice(start, end)])).toEqual([
      ["10", "if (!((1 + 2) == 3)) {\nbreak;\n}"],
      ["11", "!((1 + 2) == 3)"],
      ["12", "((1 + 2) == 3)"],
      ["13", "(1 + 2)"],
      ["14", "break;"],
      ["15", "finish();"],
    ]);
  });
});

describe("a typed value", () => {
  it.each([
    ["", '""'],
    ["Hello", '"Hello"'],
    ['say "hi"', '"say \\"hi\\""'],
    ["two\nlines", '"two\\nlines"'],
    // The author can write a line break and a tab with a backslash.
    ["two\\nlines\\t", '"two\\nlines\\t"'],
    ["C:\\folder\\", '"C:\\\\folder\\\\"'],
    ["\\\\n", '"\\\\\\n"'],
  ])("that is the text %j is in quotes", (value, java) => {
    expect(valueInJava("%s", value)).toBe(java);
  });

  it.each([
    ["", "0"],
    ["5", "5"],
    ["-3", "-3"],
    ["1.5", "1.5d"],
    [".5", ".5d"],
    ["2.", "2.d"],
    ["1.5E-3", "1.5E-3d"],
    ["1.2.3", "1.2.3"],
    ["position", "position"],
    ["list.size()", "list.size()"],
  ])("that is the number %j gets a letter when it has a decimal point", (value, java) => {
    expect(valueInJava("%d", value)).toBe(java);
  });

  it("that is a boolean is true when it is empty", () => {
    expect(valueInJava("%b", "")).toBe("true");
    expect(valueInJava("%b", "false")).toBe("false");
  });

  it("that is Java code stays as it is", () => {
    for (const place of ["%s.inputOnly", "%s.inputCode", "%s.import"]) {
      expect(valueInJava(place, 'a("b\\d");')).toBe('a("b\\d");');
    }
  });

  it("has a type when the menu is named after one", () => {
    expect(valueInJava("%m.String", "Fern")).toBe('"Fern"');
    expect(valueInJava("%m.double", "1.5")).toBe("1.5d");
    expect(valueInJava("%m.boolean", "")).toBe("true");
  });

  it("that is a view goes through the binding class when the project uses view binding", () => {
    expect(valueInJava("%m.view", "save_button")).toBe("save_button");
    expect(valueInJava("%m.view", "save_button", WITH_VIEW_BINDING)).toBe("binding.saveButton");
    expect(valueInJava("%m.textview.label", "title", WITH_VIEW_BINDING)).toBe("binding.title");
    expect(valueInJava("%m.view", "binding.title", WITH_VIEW_BINDING)).toBe("binding.title");
    expect(valueInJava("%m.varMap", "my_map", WITH_VIEW_BINDING)).toBe("my_map");
  });

  it("that is a color of the app is looked up", () => {
    const material = "R.attr.colorPrimary";

    expect(valueInJava("%m.color", "0xFFFF0000")).toBe("0xFFFF0000");
    expect(valueInJava("%m.color", "R.color.leaf")).toBe("getResources().getColor(R.color.leaf)");
    for (const value of [material, `getMaterialColor(${material})`]) {
      expect(valueInJava("%m.color", value)).toBe(
        `SketchwareUtil.getMaterialColor(MainActivity.this, ${material})`,
      );
    }
    expect(valueInJava("%m.color", material, {}, "ListFragmentActivity")).toBe(
      `SketchwareUtil.getMaterialColor(getContext(), ${material})`,
    );
  });
});

describe("a block with an empty menu", () => {
  it("has no code, like in Sketchware Pro", () => {
    const empty = block("setText", "", "Hello");
    const other = block("setVarInt", "count", 1);

    expect(javaOf([empty, other])).toBe("count = 1;");
    expect(javaOf([other, empty])).toBe("count = 1;\n");
  });
});

describe("a more block", () => {
  const plain = moreBlock("refresh", []);
  const show = moreBlock("show %s.title %d.count %b.isNew", []);
  const total = moreBlock("total %m.listStr.prices", [], "number");
  const paint = moreBlock("paint %m.view.target", []);

  it("is called with its values", () => {
    expect(javaOf([callMoreBlock(plain)])).toBe("_refresh();");
    expect(javaOf([callMoreBlock(show, "Fern", 2, block("true"))])).toBe('_show("Fern", 2, true);');
    expect(javaOf([callMoreBlock(show, "", "", "")])).toBe('_show("", 0, true);');
  });

  it("has no semicolon when it gives a value back", () => {
    expect(javaOf([block("setVarInt", "sum", callMoreBlock(total, "prices"))])).toBe(
      "sum = _total(prices);",
    );
  });

  it("takes a view that an event hands over for one of the screen with view binding", () => {
    const script = [callMoreBlock(paint, argument("view", "text"))];

    expect(javaOf(script)).toBe("_paint(_view);");
    const { text, spans } = generate(numberBlocks(script), WITH_VIEW_BINDING);
    expect(text).toBe("_paint(binding.View);");
    expect(spans.map(({ id, start, end }) => [id, text.slice(start, end)])).toEqual([
      ["10", "_paint(binding.View);"],
      ["11", "binding.View"],
    ]);
  });
});

describe("a block with a template", () => {
  const swap = { name: "swap", type: " ", spec: "swap %m.view and %s", code: "%2$s.swap(%1$s);" };
  const watch = {
    name: "watch",
    type: "e",
    spec: "watch %m.view",
    code: "watch(%s, () -> {\r\n%s\r\n}, () -> {%s});",
  };

  it("can come from Sketchware Pro", () => {
    const loop = otherBlock({ opCode: "whileLoop", type: "c", spec: "while %b" }, block("true"));

    expect(javaOf([within(loop, [block("break")])])).toBe("while(true) {\nbreak;\n}");
  });

  it("can come from the author", () => {
    const description = { customBlocks: [swap, watch] };

    expect(javaOf([customBlock(swap, "title", "x")], description)).toBe('"x".swap(title);');
    expect(javaOf([within(customBlock(watch, "title"), [block("break")])], description)).toBe(
      "watch(title, () -> {\nbreak;\n}, () -> { });",
    );
  });

  it("comes from Sketchware Pro when the author has one with the same name", () => {
    const own = { name: "setText", type: " ", spec: "%m.textview setText %s", code: "own();" };
    const ownLoop = { name: "whileLoop", type: "c", spec: "while %b", code: "own();" };
    const script = [customBlock(own, "title", "Fern"), customBlock(ownLoop, "true")];

    expect(javaOf(script, { customBlocks: [own, ownLoop] })).toBe(
      'title.setText("Fern");\nwhile(true) {\n \n}',
    );
  });

  it("has no code when its author gave it none", () => {
    const note = { name: "note", type: " ", spec: "note %s", code: "" };

    expect(javaOf([customBlock(note, "Later"), block("break")], { customBlocks: [note] })).toBe(
      "break;",
    );
  });

  it("says what is wrong with its code", () => {
    const broken = (code: string) => {
      const own = { name: "broken", type: " ", spec: "broken %s", code };
      return javaOf([customBlock(own, "x")], { customBlocks: [own] });
    };

    expect(broken("a(%4$s);")).toBe(
      "/* The code of this block could not be put together: it has 1 value, but its code asks for 4. */",
    );
    expect(broken("a(%d);")).toBe(
      '/* The code of this block could not be put together: its code contains "%d". Use "%s" for a value and "%%" for a percent sign. */',
    );
  });
});

describe("a block without any known code", () => {
  const toast = { opCode: "showToast", type: " ", spec: "toast %s for %d" };

  it("is a comment with its name and its values", () => {
    expect(javaOf([otherBlock(toast, "Hi", 5)])).toBe(
      '/* No code found for the block "showToast" with the values "Hi", 5. */',
    );
    const name = otherBlock({ opCode: "deviceName", type: "s", spec: "device name" });
    expect(javaOf([block("setText", "title", name)])).toBe(
      'title.setText(/* No code found for the block "deviceName". */);',
    );
  });

  it("still shows the blocks inside", () => {
    const run = otherBlock({ opCode: "runLater", type: "c", spec: "run later" });

    expect(javaOf([within(run, [block("break")])])).toBe(
      '/* No code found for the block "runLater". */ {\nbreak;\n}',
    );
  });

  it("was already missing when the project has its name and nothing else", () => {
    const lost = { name: "showToast", type: " ", spec: "", code: "" };

    expect(javaOf([otherBlock(toast, "Hi", 5)], { customBlocks: [lost] })).toContain(
      'No code found for the block "showToast"',
    );
  });

  it("cannot end its comment too early", () => {
    const odd = otherBlock({ opCode: "a*/b", type: " ", spec: "%s.inputOnly" }, "*/ x */");

    expect(javaOf([odd])).toBe(
      '/* No code found for the block "a* /b" with the value * / x * /. */',
    );
  });
});

describe("a damaged script", () => {
  const IF = "if %b then";
  const usedTwice = (opCode: string) =>
    `/* The block "${opCode}" is already used in another place of this script. */`;

  it("leaves out blocks that are not there", () => {
    const blocks = [
      savedBlock(1, "if", IF, { parameters: ["@8"], subStack1: 9, nextBlock: 2 }),
      savedBlock(2, "doToast", "Toast %s", { parameters: ["@8"], nextBlock: 9 }),
    ];

    expect(generate(blocks).text).toBe(
      'if () {\n\n}\nSketchwareUtil.showMessage(getApplicationContext(), "");\n',
    );
  });

  it("can have too few or too many values", () => {
    const toast = "%m.textview setText %s";

    expect(generate([savedBlock(1, "setText", toast, { parameters: ["title"] })]).text).toBe(
      'title.setText("");',
    );
    expect(generate([savedBlock(1, "setText", toast)]).text).toBe("");
    expect(
      generate([savedBlock(1, "setText", toast, { parameters: ["title", "a", "b"] })]).text,
    ).toBe('title.setText("a");');
    expect(generate([savedBlock(1, "setText", "")]).text).toBe(".setText();");
  });

  it("can have a block that contains or follows itself", () => {
    const loops = [
      savedBlock(1, "if", IF, { parameters: ["@1"], subStack1: 2, nextBlock: 1 }),
      savedBlock(2, "forever", "forever", { subStack1: 2 }),
    ];

    expect(generate(loops).text).toBe(
      [
        `if (${usedTwice("if")}) {`,
        "while(true) {",
        usedTwice("forever"),
        "}",
        "}",
        usedTwice("if"),
      ].join("\n"),
    );
  });

  it("shows a block once when several others lead to it", () => {
    const count = 60;
    const doubling = Array.from({ length: count }, (_, id) =>
      savedBlock(id, "+", "%d + %d", { parameters: [`@${id + 1}`, `@${id + 1}`] }),
    );
    const { text } = generate(doubling);

    expect(text.match(/\+ \/\* The block/g)).toHaveLength(count - 1);
    expect(text.length).toBeLessThan(10_000);
  });

  it("can have very many blocks in a row", () => {
    const count = 50_000;
    const chain = Array.from({ length: count }, (_, id) =>
      savedBlock(id, "break", "stop", { nextBlock: id + 1 }),
    );

    expect(generate(chain).text).toBe("break;\n".repeat(count));
  });

  it("can have very many blocks inside of each other", () => {
    const count = 20_000;
    const values = Array.from({ length: count }, (_, id) =>
      savedBlock(id, "not", "not %b", { parameters: [`@${id + 1}`] }),
    );
    const stacks = Array.from({ length: count }, (_, id) =>
      savedBlock(id, "forever", "forever", { subStack1: id + 1 }),
    );
    const tooDeep = "/* The blocks in this place are nested too deeply to show their code. */";

    expect(generate(values).text).toBe("!".repeat(501) + tooDeep);
    expect(generate(stacks).text).toContain(`while(true) {\n${tooDeep}\n}`);
  });

  it("does not grow without limit when a template uses its value many times", () => {
    const many = { name: "many", type: " ", spec: "many %s", code: "%1$s".repeat(100) };
    const nested = Array.from({ length: 20 }, (_, id) =>
      savedBlock(id, "many", many.spec, { parameters: [`@${id + 1}`] }),
    );
    const long = { ...many, code: "x".repeat(1_000_000) };
    const row = Array.from({ length: 1000 }, (_, id) =>
      savedBlock(id, "many", many.spec, { nextBlock: id + 1 }),
    );

    const { text } = generate(nested, { customBlocks: [many] });
    expect(text).toContain("The code of this block could not be put together: it is too long.");
    expect(text.length).toBeLessThan(10_000);
    expect(generate(row, { customBlocks: [long] }).text).toBe(
      "/* This script is too long to show its code. */",
    );
  });

  it("can have names that every JavaScript object knows", () => {
    const blocks = [
      savedBlock(1, "constructor", "%m.constructor", { parameters: ["__proto__"], nextBlock: 2 }),
      savedBlock(2, "__proto__", ""),
    ];

    expect(generate(blocks).text).toBe(
      '/* No code found for the block "constructor" with the value __proto__. */\n' +
        '/* No code found for the block "__proto__". */',
    );
  });
});
