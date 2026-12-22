import { describe, expect, it } from "vitest";
import {
  argument,
  block,
  buildSwb,
  numberBlocks,
  otherBlock,
  variable,
  type BlockDescription,
  type CustomBlockDescription,
} from "../../../test/support/build-swb";
import { openSwb } from "../open";
import type { ColorTheme } from "../tables/blocks";
import { createAppearance } from "./appearance";

const UNKNOWN = "#8a55d7";

function lookOf(
  shown: BlockDescription,
  customBlocks: CustomBlockDescription[] = [],
  theme: ColorTheme = "light",
) {
  const project = openSwb(buildSwb({ customBlocks }));
  return createAppearance(project, theme)(numberBlocks([shown])[0]!);
}

const greet: CustomBlockDescription = {
  name: "greet",
  type: " ",
  spec: "greet the visitor",
  code: "greet();",
};

describe("a classic block", () => {
  it("has a fixed text and color, whatever the script says", () => {
    const saved = otherBlock({ opCode: "finishActivity", type: "f", spec: "something else" });
    expect(lookOf(saved)).toEqual({ spec: "Finish Activity", elseLabel: "", color: "#32a4e3" });
  });

  it("has the word else between its two parts", () => {
    expect(lookOf(block("ifElse", "")).elseLabel).toBe("else");
  });

  it("looks at the theme", () => {
    const show = otherBlock({ opCode: "dialogShow", type: " ", spec: "" });
    expect(lookOf(show).color).toBe("#32a4e3");
    expect(lookOf(show, [], "dark").color).toBe("#32a4e4");
  });

  it("shows the name of a variable, a value of the event or a more block", () => {
    expect(lookOf(variable("total", "number"))).toMatchObject({ spec: "total", color: "#f77542" });
    expect(lookOf(argument("position", "number"))).toEqual({
      spec: "position",
      elseLabel: "",
      color: UNKNOWN,
    });
    const call = otherBlock({ opCode: "definedFunc", type: " ", spec: "show list" });
    expect(lookOf(call)).toEqual({ spec: "show list", elseLabel: "", color: UNKNOWN });
  });

  it("does not take its look from a block of the author with the same name", () => {
    const finish = { ...greet, name: "finishActivity", color: 0xff112233 | 0 };
    const arg = { ...greet, name: "getArg", color: 0xff112233 | 0 };
    expect(lookOf(block("finishActivity"), [finish]).color).toBe("#32a4e3");
    expect(lookOf(argument("position", "number"), [arg]).color).toBe(UNKNOWN);
  });
});

describe("a block that Sketchware Pro added", () => {
  it("has the text of the script and a color of its own", () => {
    const saved = otherBlock({ opCode: "tryCatch", type: "e", spec: "attempt" });
    expect(lookOf(saved)).toEqual({ spec: "attempt", elseLabel: "catch", color: "#ccb12e" });
  });

  it("has its usual text when the script has none", () => {
    expect(lookOf(otherBlock({ opCode: "tryCatch", type: "e", spec: "" })).spec).toBe("try");
  });

  it("wins over a block of the author with the same name", () => {
    const own = { ...greet, name: "tryCatch", color: 0xff112233 | 0 };
    const saved = otherBlock({ opCode: "tryCatch", type: "e", spec: "try" });
    expect(lookOf(saved, [own]).color).toBe("#ccb12e");
  });
});

describe("a block of the author", () => {
  const saved = otherBlock({ opCode: "greet", type: " ", spec: "greet everybody" });

  it("has the text of the script and the color from the collection", () => {
    const own = { ...greet, spec2: "or not", color: 0xff112233 | 0, paletteColor: 0xff445566 | 0 };
    expect(lookOf(saved, [own])).toEqual({
      spec: "greet everybody",
      elseLabel: "or not",
      color: "#112233",
    });
  });

  it("has the text from the collection when the script has none", () => {
    expect(lookOf({ ...saved, spec: "" }, [greet]).spec).toBe("greet the visitor");
  });

  it("has the color of its palette when it has none of its own", () => {
    expect(lookOf(saved, [{ ...greet, paletteColor: 0xff445566 | 0 }]).color).toBe("#445566");
  });

  it("has the color of an unknown block when there is no color at all", () => {
    expect(lookOf(saved, [greet]).color).toBe(UNKNOWN);
  });
});

describe("a block that nothing is known about", () => {
  it("has the text of the script, or its name when there is none", () => {
    const saved = otherBlock({ opCode: "mystery", type: " ", spec: "do something" });
    expect(lookOf(saved)).toEqual({ spec: "do something", elseLabel: "", color: UNKNOWN });
    expect(lookOf({ ...saved, spec: "" }).spec).toBe("mystery");
  });
});
