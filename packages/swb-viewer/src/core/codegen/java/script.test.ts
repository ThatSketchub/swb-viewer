import { describe, expect, it } from "vitest";

import { buildProject } from "../../../../test/support/build-project";
import {
  block,
  numberBlocks,
  onCreate,
  otherBlock,
  viewEvent,
  within,
} from "../../../../test/support/build-swb";
import { SwbError } from "../../errors";
import { scriptToJava } from "./script";

const ON_CREATE = "onCreate_initializeLogic";

describe("scriptToJava", () => {
  const project = buildProject({
    screens: [{ name: "main" }, { name: "plant_list" }, { name: "help_fragment" }],
    logic: {
      "MainActivity.java": {
        scripts: [
          onCreate([within(block("if", "isNew"), [block("doToast", "Welcome")])]),
          viewEvent("Button", "save", "onClick", []),
        ],
      },
      "PlantListActivity.java": {
        scripts: [onCreate([block("addSourceDirectly", "$className.open($context);")])],
      },
      "HelpFragmentActivity.java": {
        scripts: [onCreate([block("addSourceDirectly", "$className.open($context);")])],
      },
    },
  });

  it("gives the indented code and where every block is in it", () => {
    const { text, spans } = scriptToJava(project, "MainActivity.java", ON_CREATE);

    expect(text).toBe(
      'if (isNew) {\n\tSketchwareUtil.showMessage(getApplicationContext(), "Welcome");\n}',
    );
    expect(spans).toEqual([
      { kind: "block", script: ON_CREATE, id: "10", start: 0, end: text.length },
      { kind: "block", script: ON_CREATE, id: "11", start: 14, end: text.length - 2 },
    ]);
  });

  it("fills in the class and the context, which authors can use in their own code", () => {
    expect(scriptToJava(project, "PlantListActivity.java", ON_CREATE).text).toBe(
      "PlantListActivity.open(PlantListActivity.this);",
    );
    expect(scriptToJava(project, "HelpFragmentActivity.java", ON_CREATE).text).toBe(
      "HelpFragmentActivity.open(getContext());",
    );
  });

  it("is empty for a script without blocks", () => {
    const nothing = { text: "", spans: [] };

    expect(scriptToJava(project, "MainActivity.java", "save_onClick")).toEqual(nothing);
    const { logic } = buildProject({ logic: {} });
    expect(scriptToJava({ ...project, logic }, "MainActivity.java", ON_CREATE)).toEqual(nothing);
  });

  it("says which name is not in the project", () => {
    expect(() => scriptToJava(project, "MainActivity.java", "constructor")).toThrow(
      new SwbError("missing-file", "MainActivity.java has no script with the name constructor."),
    );
    expect(() => scriptToJava(project, "toString", ON_CREATE)).toThrow(
      new SwbError("missing-file", "The project has no activity with the name toString."),
    );
  });

  it("keeps the lines that end with a carriage return", () => {
    const code = "// a note\rsave();\r\nclose();\r";
    const lines = [block("addSourceDirectly", code), block("doToast", "one\r\ntwo\rthree")];
    const own = buildProject({ logic: { "MainActivity.java": { scripts: [onCreate(lines)] } } });

    expect(scriptToJava(own, "MainActivity.java", ON_CREATE).text.split("\n")).toEqual([
      "// a note",
      "save();",
      "close();",
      'SketchwareUtil.showMessage(getApplicationContext(), "one\\ntwo\\nthree");',
    ]);
  });

  it("stays small for brackets that are never closed and for a name that is used too often", () => {
    const textOf = (code: string, className = "MainActivity") => {
      const own = buildProject({
        logic: {
          "MainActivity.java": { scripts: [onCreate([block("addSourceDirectly", code)])] },
        },
      });
      own.activities[0]!.className = className;
      return scriptToJava(own, "MainActivity.java", ON_CREATE).text;
    };

    expect(textOf("{\n".repeat(30_000)).length).toBeLessThan(3_100_000);
    const tooLong = "/* This script is too long to show its code. */";
    expect(textOf("{\n".repeat(1_000_000))).toBe(tooLong);
    expect(textOf("$className ".repeat(200_000), "a".repeat(255))).toBe(tooLong);
  });

  it("also works for the scripts of a screen that was deleted", () => {
    const color = otherBlock(
      { opCode: "setBgColor", type: " ", spec: "%m.view setBackgroundColor %m.color" },
      "root",
      "R.attr.colorPrimary",
    );
    const scripts = { [ON_CREATE]: numberBlocks([color]) };
    const logic = { ...project.logic["MainActivity.java"]!, scripts };
    const withRest = { ...project, logic: { ...project.logic, "OldActivity.java": logic } };

    expect(scriptToJava(withRest, "OldActivity.java", ON_CREATE).text).toContain(
      "OldActivity.this, R.attr.colorPrimary",
    );
  });
});
