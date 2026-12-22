import { describe, expect, it } from "vitest";

import { splitSpec } from "../blocks/spec";
import {
  classicColor,
  classicSpec,
  extraBlock,
  menuBlockType,
  menuLabel,
  UNKNOWN_BLOCK_COLOR,
  type ExtraBlock,
} from "./blocks";
import { CLASSIC_BLOCKS } from "./data/classic-blocks";
import { EXTRA_BLOCKS } from "./data/extra-blocks";

const VIEWS = "#0674cf";
const COMPONENTS = "#32a4e3";
const LISTS = "#d05546";
const VARIABLES = "#f77542";
const CONTROL = "#ccb12e";
const HEADERS = "#bb8a25";

const EVERY_EXTRA_NAME = EXTRA_BLOCKS.flatMap(({ blocks }) => Object.keys(blocks));

describe("classicSpec", () => {
  it("knows the text of the classic blocks", () => {
    expect(classicSpec("if")).toBe("if %b then");
    expect(classicSpec("setText")).toBe("%m.textview setText %s");
    expect(classicSpec("&&")).toBe("%b and %b");
    expect(classicSpec("%")).toBe("%d % %d");
    expect(classicSpec("else")).toBe("else");
  });

  it("leaves the blocks out that bring their own text", () => {
    expect(["getVar", "getArg", "getResStr", "definedFunc"].map(classicSpec)).toEqual(
      Array.from({ length: 4 }, () => undefined),
    );
  });

  it("does not know blocks that Sketchware Pro or an author added", () => {
    expect(classicSpec("whileLoop")).toBeUndefined();
    expect(classicSpec("myOwnBlock")).toBeUndefined();
  });
});

describe("classicColor", () => {
  it("gives the blocks of one kind the same color", () => {
    expect(classicColor("setText", " ", "light")).toBe(VIEWS);
    expect(classicColor("webViewGoBack", " ", "light")).toBe(VIEWS);
    expect(classicColor("dialogShow", " ", "light")).toBe(COMPONENTS);
    expect(classicColor("addListStr", " ", "light")).toBe(LISTS);
    expect(classicColor("mapPut", " ", "light")).toBe(VARIABLES);
    expect(classicColor("ifElse", "e", "light")).toBe(CONTROL);
  });

  it("adjusts the color to the theme", () => {
    expect(classicColor("dialogShow", " ", "dark")).toBe("#32a4e4");
  });

  it("gives every header the same color", () => {
    expect(classicColor("", "h", "light")).toBe(HEADERS);
    expect(classicColor("setText", "h", "light")).toBe(HEADERS);
    expect(classicColor("myOwnBlock", "h", "light")).toBe(HEADERS);
  });

  it("looks at what a variable holds", () => {
    const colorOf = (type: string) => classicColor("getVar", type, "light");

    expect(colorOf("v")).toBe(VIEWS);
    expect(colorOf("p")).toBe(COMPONENTS);
    expect(colorOf("l")).toBe(LISTS);
    expect(["b", "d", "s", "a"].map(colorOf)).toEqual(Array.from({ length: 4 }, () => VARIABLES));
  });

  it("knows the color of a text from the resources", () => {
    expect(classicColor("getResStr", "s", "light")).toBe("#6389da");
  });

  it("has no color for anything else", () => {
    for (const opCode of ["else", "getArg", "definedFunc", "whileLoop", "myOwnBlock"]) {
      expect(classicColor(opCode, " ", "light")).toBeUndefined();
    }
    expect(UNKNOWN_BLOCK_COLOR).toBe("#8a55d7");
  });
});

describe("extraBlock", () => {
  it("describes a block completely", () => {
    expect(extraBlock("tryCatch")).toEqual({
      name: "tryCatch",
      type: "e",
      typeName: "",
      spec: "try",
      spec2: "catch",
      code: "try {\n%s\n} catch (Exception e) {\n%s\n}",
      colors: { light: CONTROL, dark: CONTROL },
    });
    expect(extraBlock("viewGetChildAt")?.typeName).toBe("View");
  });

  it("has the shapes that scripts use", () => {
    expect(extraBlock("isConnected")?.type).toBe("b");
    expect(extraBlock("returnMap")?.type).toBe("f");
    expect(extraBlock("deleteMapFromListmap")?.type).toBe(" ");
  });

  it("gives the two video blocks the same code apart from the last call", () => {
    const code = extraBlock("YTPVSetListener")!.code;

    expect(code).toContain("youTubePlayer.cueVideo(videoId, 0);");
    expect(extraBlock("YTPVSetListenerAutoplay")!.code).toBe(code.replace("cueVideo", "loadVideo"));
  });

  it("has the code of classic blocks that Sketchware Pro describes once more", () => {
    const both = EVERY_EXTRA_NAME.filter((name) => classicSpec(name) !== undefined);

    expect(both.sort()).toEqual([
      "addSourceDirectly",
      "stringReplaceAll",
      "stringReplaceFirst",
      "viewOnClick",
    ]);
    expect(extraBlock("viewOnClick")!.code).toContain("setOnClickListener");
  });

  it("does not know other blocks", () => {
    expect(extraBlock("setText")).toBeUndefined();
    expect(extraBlock("myOwnBlock")).toBeUndefined();
  });
});

describe("the block data", () => {
  it("has every block once", () => {
    const classicNames = CLASSIC_BLOCKS.flatMap(({ blocks }) => Object.keys(blocks));

    expect(new Set(classicNames).size).toBe(classicNames.length);
    expect(new Set(EVERY_EXTRA_NAME).size).toBe(EVERY_EXTRA_NAME.length);
  });

  it("has no carriage returns in the code", () => {
    expect(EVERY_EXTRA_NAME.filter((name) => extraBlock(name)!.code.includes("\r"))).toEqual([]);
  });

  it("uses every value of a block in its code", () => {
    const wrong = EVERY_EXTRA_NAME.map((name) => extraBlock(name)!)
      .filter((block) => block.code !== "")
      .filter((block) => countCodeValues(block.code) !== countBlockValues(block));

    expect(wrong.map((block) => block.name)).toEqual([]);
  });
});

describe("menus", () => {
  it("has a name for the common menus", () => {
    expect(menuLabel("view")).toBe("View");
    expect(menuLabel("file")).toBe("SharedPreferences");
    expect(menuLabel("listStr")).toBe("List String");
    expect(menuLabel("fabsize")).toBe("Fab Size");
  });

  it("calls any other menu by its own name", () => {
    expect(menuLabel("visible")).toBe("visible");
    expect(menuLabel("myMenu")).toBe("myMenu");
    expect(menuLabel("")).toBe("");
  });

  it("knows the shape of a value from a menu", () => {
    expect(menuBlockType("varMap")).toBe("a");
    expect(menuBlockType("listMap")).toBe("l");
    expect(menuBlockType("intent")).toBe("p");
    expect(menuBlockType("textview")).toBe("v");
    expect(menuBlockType("camera")).toBe("v");
    expect(menuBlockType("myMenu")).toBe("v");
  });
});

describe("names that every JavaScript object has", () => {
  it("are not blocks or menus", () => {
    for (const name of ["__proto__", "constructor", "hasOwnProperty", "valueOf"]) {
      expect(classicSpec(name)).toBeUndefined();
      expect(classicColor(name, " ", "light")).toBeUndefined();
      expect(extraBlock(name)).toBeUndefined();
      expect(menuLabel(name)).toBe(name);
      expect(menuBlockType(name)).toBe("v");
    }
  });

  it("can still be the name of a real block", () => {
    expect(classicSpec("toString")).toBe("toString %d without decimal");
  });
});

/** How many values the code asks for: `%s` takes the next one, `%2$s` the second one. */
function countCodeValues(code: string): number {
  const numbered = [...code.matchAll(/%(\d+)\$s/g)].map((match) => Number(match[1]));
  const inOrder = [...code.matchAll(/%\d*s/g)];
  return Math.max(inOrder.length, ...numbered);
}

/** The values in the text, and one more for each group of blocks inside the block. */
function countBlockValues({ spec, type }: ExtraBlock): number {
  const fields = splitSpec(spec).filter((token) => token.kind === "field").length;
  return fields + (type === "e" ? 2 : type === "c" ? 1 : 0);
}
