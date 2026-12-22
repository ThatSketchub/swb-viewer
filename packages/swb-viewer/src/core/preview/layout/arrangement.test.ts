import { describe, expect, it } from "vitest";
import { buildProject } from "../../../../test/support/build-project";
import {
  activityEvent,
  block,
  callMoreBlock,
  moreBlock,
  onCreate,
  otherBlock,
  type LogicDescription,
  type ScriptDescription,
} from "../../../../test/support/build-swb";
import { readArrangements } from "./arrangement";
import { MATCH_PARENT, WRAP_CONTENT } from "./settings";

const read = (...scripts: ScriptDescription[]) => readLogic({ scripts });

function readLogic(logic: LogicDescription) {
  const project = buildProject({ logic: { "MainActivity.java": logic } });
  return Object.fromEntries(readArrangements(project.logic["MainActivity.java"]));
}

const source = (code: string) =>
  otherBlock({ opCode: "addSourceDirectly", type: " ", spec: "%s.inputOnly" }, code);

describe("readArrangements", () => {
  it.each([
    [`list.setLayoutManager(new LinearLayoutManager(this));`, { isHorizontal: false }],
    [
      `list.setLayoutManager(new LinearLayoutManager(this, LinearLayoutManager.HORIZONTAL, false));`,
      { isHorizontal: true },
    ],
    [
      `list.setLayoutManager( new GridLayoutManager(MainActivity.this, 3) );`,
      { isHorizontal: false, columns: 3 },
    ],
    [
      `list.setLayoutManager(new StaggeredGridLayoutManager(2, StaggeredGridLayoutManager.VERTICAL));`,
      { isHorizontal: false, columns: 2 },
    ],
    [`list.setNumColumns(4);`, { columns: 4 }],
    [`list.setNumColumns(400);`, {}],
    [`list.setLayoutManager(manager);`, { isHorizontal: false }],
  ])("reads source code: %s", (code, arrangement) => {
    expect(read(onCreate([source(code)]))).toEqual({ list: arrangement });
  });

  it("keeps the first arrangement, because later ones need somebody to do something", () => {
    const first = onCreate([block("gridSetNumColumns", "grid", 3)]);
    const later = activityEvent("onBackPressed", [block("gridSetNumColumns", "grid", 1)]);

    expect(read(first, later)).toEqual({ grid: { columns: 3 } });
  });

  it("follows the last call inside one script, without the columns of the ones before it", () => {
    const code = [
      "list.setLayoutManager(new GridLayoutManager(this, 3));",
      "list.setLayoutManager(new LinearLayoutManager(this));",
    ];

    expect(read(onCreate(code.map(source)))).toEqual({ list: { isHorizontal: false } });
  });

  it("looks first at what runs when the screen opens, also in More Blocks", () => {
    const arrange = moreBlock("arrange", [block("gridSetNumColumns", "grid", 3)]);
    const logic = {
      moreBlocks: [arrange],
      scripts: [
        activityEvent("onBackPressed", [block("gridSetNumColumns", "grid", 1)]),
        onCreate([callMoreBlock(arrange)]),
      ],
    };

    expect(readLogic(logic)).toEqual({ grid: { columns: 3 } });
  });

  it("reads the name of a list that stands in a block of its own", () => {
    const list = otherBlock({ opCode: "getVar", type: "v", spec: "grid" });

    expect(read(onCreate([block("gridSetNumColumns", list, 2)]))).toEqual({
      grid: { columns: 2 },
    });
  });

  it("reads the size of the items", () => {
    const size = otherBlock(
      { opCode: "setRecyclerViewLayoutParams", type: " ", spec: "%m.lp %m.lp" },
      "WRAP_CONTENT",
      "MATCH_PARENT",
    );
    const script = {
      event: { eventType: 1, targetType: 48 },
      targetId: "list",
      eventName: "onBindCustomView",
      blocks: [size],
    };

    expect(read(script)).toEqual({
      list: { itemSize: { width: WRAP_CONTENT, height: MATCH_PARENT } },
    });
  });

  it("finds nothing in a screen without code", () => {
    expect(readArrangements(undefined).size).toBe(0);
  });
});
