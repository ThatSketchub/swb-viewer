import { describe, expect, it } from "vitest";
import { block, numberBlocks } from "../../../test/support/build-swb";
import type { ActivityLogic, EventEntry } from "../types";
import { listScripts, moreBlockName, scriptHeader, splitReturnType } from "./scripts";

const EMPTY: ActivityLogic = {
  javaName: "MainActivity.java",
  variables: [],
  lists: [],
  components: [],
  events: [],
  moreBlocks: [],
  scripts: {},
};

const event = (eventType: number, targetId: string, eventName: string): EventEntry => ({
  key: `${targetId}_${eventName}`,
  eventType,
  targetId,
  targetType: 0,
  eventName,
});

const moreBlock = (name: string, spec: string) => ({ key: `${name}_moreBlock`, name, spec });

/** `<group>: <title>` for each script. */
const list = (logic: Partial<ActivityLogic>) =>
  listScripts({ ...EMPTY, ...logic }).map(({ group, title }) => `${group}: ${title}`);

describe("listScripts", () => {
  it("always starts with the script that runs when the activity is created", () => {
    const [first] = listScripts({
      ...EMPTY,
      scripts: { onCreate_initializeLogic: numberBlocks([block("openDrawer")]) },
    });
    expect(first).toMatchObject({ target: "onCreate", title: "On activity create", blockCount: 1 });
    expect(list({})).toEqual(["activity: On activity create"]);
  });

  it("lists the scripts by group, and in the order of the project inside a group", () => {
    const events = [
      event(4, "_drawer_close", "onClick"),
      event(2, "tick", "onAccuracyChanged"),
      event(1, "save", "onClick"),
      event(3, "onBackPressed", "onBackPressed"),
      event(1, "cancel", "onClick"),
    ];
    const moreBlocks = [moreBlock("showList", "showList %s.title")];
    const scripts = { old_onClick: [] };
    const groups = listScripts({ ...EMPTY, events, moreBlocks, scripts });
    expect(groups.map(({ group, target }) => `${group} ${target}`)).toEqual([
      "activity onCreate",
      "activity onBackPressed",
      "view save",
      "view cancel",
      "component tick",
      "drawer _drawer_close",
      "moreBlock showList",
      "unused old",
    ]);
  });

  it("counts the blocks of a script, also when none were saved", () => {
    const events = [event(1, "save", "onClick"), event(1, "cancel", "onClick")];
    const scripts = { save_onClick: numberBlocks([block("openDrawer"), block("openDrawer")]) };
    const counts = listScripts({ ...EMPTY, events, scripts }).map((script) => script.blockCount);
    expect(counts).toEqual([0, 2, 0]);
  });

  it("finds the target and the event of a script that has no event any more", () => {
    const scripts = { my_old_button_onClick: [], show_list_moreBlock: [], leftover: [], _odd: [] };
    const unused = listScripts({ ...EMPTY, scripts }).slice(1);
    expect(unused).toMatchObject([
      { target: "my_old_button", eventName: "onClick", title: "When my_old_button clicked" },
      { target: "show_list", eventName: "moreBlock", title: "Define show_list" },
      { target: "leftover", eventName: "" },
      { target: "_odd", eventName: "" },
    ]);
    expect(new Set(unused.map(({ group }) => group))).toEqual(new Set(["unused"]));
  });

  it("says what a more block returns", () => {
    const titleOf = (name: string, spec = "") =>
      listScripts({ ...EMPTY, moreBlocks: [moreBlock(name, spec)] })[1]!.title;
    expect(titleOf("show", "show the list %s.title")).toBe("Define show the list");
    expect(titleOf("total[double]")).toBe("Define total (returns double)");
    expect(titleOf("rows[l|List Map]")).toBe("Define rows (returns List Map)");
    expect(titleOf("total[double]", "total[double] of %d.price")).toBe(
      "Define total (returns double) of",
    );
  });

  it("leaves the return type out of the name of a more block", () => {
    const [, script] = listScripts({ ...EMPTY, moreBlocks: [moreBlock("total[double]", "")] });
    expect(script!.target).toBe("total");
  });
});

describe("splitReturnType", () => {
  it("takes the type out of the square brackets", () => {
    expect(splitReturnType("rows[l|List Map] of %s.name")).toEqual({
      before: "rows",
      type: "l|List Map",
      after: " of %s.name",
    });
    expect(splitReturnType("[String]")).toEqual({ before: "", type: "String", after: "" });
  });

  it("finds no type without a pair of brackets", () => {
    for (const spec of ["show", "a[b", "a]b", "a]b[c"]) {
      expect(splitReturnType(spec)).toEqual({ before: spec, type: null, after: "" });
    }
    expect(moreBlockName("a]b[c")).toBe("a]b[c");
  });
});

describe("scriptHeader", () => {
  it("has a value block for everything that the event hands over", () => {
    const {
      spec,
      color,
      arguments: values,
    } = scriptHeader("When list %d.position %s.text %b.isChecked", "light");
    expect(spec).toBe("When list %d.position %s.text %b.isChecked");
    expect(color).toBe("#bb8a25");
    expect(values).toMatchObject([
      { id: "0", opCode: "getArg", type: "d", spec: "position" },
      { id: "1", opCode: "getArg", type: "s", spec: "text" },
      { id: "2", opCode: "getArg", type: "b", spec: "isChecked" },
    ]);
  });

  it("gives a value from a menu the shape and the name of the menu", () => {
    const { arguments: values } = scriptHeader("show %m.listMap.rows %m.view.box %m.view", "light");
    expect(values).toMatchObject([
      { type: "l", typeName: "List Map", spec: "rows" },
      { type: "v", typeName: "View", spec: "box" },
      null,
    ]);
  });
});
