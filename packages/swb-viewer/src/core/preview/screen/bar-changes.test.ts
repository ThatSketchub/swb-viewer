import { describe, expect, it } from "vitest";
import { buildProject } from "../../../../test/support/build-project";
import {
  activityEvent,
  block,
  callMoreBlock,
  customBlock,
  moreBlock,
  onCreate,
  otherBlock,
  variable,
  type LogicDescription,
  type ScriptDescription,
  type SwbDescription,
} from "../../../../test/support/build-swb";
import { expectQuick } from "../../../../test/support/time";
import { readBarChanges } from "./bar-changes";

const NOTHING = {
  title: null,
  statusBarColor: null,
  hidesToolbar: false,
  hidesBackButton: false,
};

function readLogic(logic: LogicDescription, description: SwbDescription = {}) {
  const project = buildProject({ ...description, logic: { "MainActivity.java": logic } });
  return readBarChanges(project, project.activities[0]);
}
const read = (...scripts: ScriptDescription[]) => readLogic({ scripts });

const source = (code: string) =>
  otherBlock({ opCode: "addSourceDirectly", type: " ", spec: "%s.inputOnly" }, code);

describe("readBarChanges", () => {
  it.each([
    [`setTitle("Plants");`, { title: "Plants" }],
    [`setTitle(name);`, {}],
    [
      `getWindow().setStatusBarColor(Color.parseColor("#FF3F51B5"));`,
      { statusBarColor: "#FF3F51B5" },
    ],
    [`w.setStatusBarColor(0xFF3F51B5);`, { statusBarColor: "#FF3F51B5" }],
    [`w.setStatusBarColor(getColor(R.color.night));`, {}],
    [`getSupportActionBar().hide();`, { hidesToolbar: true }],
    [`getActionBar().hide();`, { hidesToolbar: true }],
    [`_app_bar.setVisibility(View.GONE);`, { hidesToolbar: true }],
    [`_app_bar . setVisibility (android.view.View.GONE);`, { hidesToolbar: true }],
    [`_toolbar.setVisibility(View.VISIBLE);`, {}],
    [`_toolbar.setVisibility(View.GONE);\n_toolbar.setVisibility(View.VISIBLE);`, {}],
    [`// getSupportActionBar().hide();`, {}],
    [`getSupportActionBar() .setTitle("Say \\"hi\\"");`, { title: 'Say \\"hi\\"' }],
    [`dialog.setTitle("Plants");`, {}],
    [`getSupportActionBar().setDisplayHomeAsUpEnabled( false );`, { hidesBackButton: true }],
  ])("reads source code: %s", (code, changes) => {
    expect(read(onCreate([source(code)]))).toEqual({ ...NOTHING, ...changes });
  });

  it("reads the block that shows and hides a view", () => {
    expect(read(onCreate([block("setVisible", "_toolbar", "GONE")])).hidesToolbar).toBe(true);
    expect(read(onCreate([block("setVisible", "image", "GONE")])).hidesToolbar).toBe(false);
  });

  it("follows the More Blocks that run at the start, also when they run each other", () => {
    const hide = moreBlock("hide", []);
    hide.blocks.push(source("_toolbar.setVisibility(View.GONE);"), callMoreBlock(hide));
    const show = moreBlock("show", [callMoreBlock(hide)]);

    const started = readLogic({
      moreBlocks: [hide, show],
      scripts: [onCreate([callMoreBlock(show)])],
    });
    expect(started.hidesToolbar).toBe(true);
    expect(readLogic({ moreBlocks: [hide, show] }).hidesToolbar).toBe(false);
  });

  it("reads the code of the blocks that the author made", () => {
    const hideBar = {
      name: "hideBar",
      type: " ",
      spec: "hide the bar",
      code: "_toolbar.setVisibility(View.GONE);",
    };
    const scripts = [onCreate([customBlock(hideBar)])];
    expect(readLogic({ scripts }, { customBlocks: [hideBar] }).hidesToolbar).toBe(true);
  });

  it("does not know a title that comes from a variable", () => {
    expect(read(onCreate([block("setTitle", variable("name", "text"))])).title).toBeNull();
  });

  it("looks at what runs before the screen shows, and at nothing else", () => {
    expect(read(activityEvent("onStart", [block("setTitle", "Plants")])).title).toBe("Plants");
    expect(read(activityEvent("onBackPressed", [block("setTitle", "Plants")])).title).toBeNull();
    expect(readBarChanges(buildProject({}), undefined)).toEqual(NOTHING);
  });

  it("needs little time for long source code", () => {
    const part =
      'setTitle(         "getSupportActionBar()       setStatusBarColor(Color.parseColor( ';
    expectQuick(() => {
      read(onCreate([source(part.repeat(5_000))]));
      read(onCreate([source("_toolbar.setVisibility(".repeat(50_000))]));
    });
  });
});
