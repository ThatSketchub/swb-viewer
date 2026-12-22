/** What all parts of an activity's Java file work with. */
import type {
  ActivityLogic,
  Block,
  LayoutFile,
  ScreenFile,
  SwbProject,
  ViewNode,
} from "../../../types";
import { collectAppFacts, type AppFacts } from "../../facts";
import { inHashMapOrder } from "../../java-text";
import { MAX_LENGTH } from "../../limits";
import type { CodeMarks } from "../../marks";
import { blocksToJava } from "../blocks";
import { commentToJava } from "../blocks/comments";

/** An activity with everything that its code is made from. */
export interface ActivityScope {
  project: SwbProject;
  facts: AppFacts;
  screen: ScreenFile;
  className: string;
  isFragment: boolean;
  logic: ActivityLogic;
  layout: LayoutFile | undefined;
  /** Every view of the screen, in the order of the file. */
  views: readonly ViewNode[];
  /** Every view of the drawer. Empty when the screen has none. */
  drawerViews: readonly ViewNode[];
  /** The blocks of all scripts, in the order in which Sketchware Pro collects things from them. */
  blocks: readonly Block[];
  /** The code of a script with its marks. Empty when the script has no blocks. */
  script: (key: string) => string;
  /** Puts something else in the place of a script. A click on the script then still leads there. */
  insteadOfScript: (key: string, code: string) => string;
  /**
   * Writes a part that the project can make very long, or only a comment once such parts have
   * filled the file. A small project can use the same script or the same layout thousands of times.
   */
  withinLimit: (write: () => string) => string;
}

/** Every class becomes a file, and the names of files cannot be longer on Android. */
const MAX_CLASS_NAME = 255;

/** The result is `undefined` without such an activity, and for one with a name that is too long. */
export function createActivityScope(
  project: SwbProject,
  javaName: string,
  marks: CodeMarks,
): ActivityScope | undefined {
  const screen = project.activities.find((activity) => activity.javaName === javaName);
  if (!screen?.className || screen.className.length > MAX_CLASS_NAME) return undefined;

  const { className, name, layoutName, hasDrawer } = screen;
  const facts = collectAppFacts(project);
  const logic = ownEntry(project.logic, javaName) ?? noLogic(javaName);
  const layout = ownEntry(project.layouts, layoutName);

  const codes = new Map<string, string>();
  const codeOf = (scriptKey: string) => {
    let code = codes.get(scriptKey);
    if (code === undefined) {
      const blocks = ownEntry(logic.scripts, scriptKey) ?? [];
      code = blocksToJava(blocks, { project, facts, className, scriptKey, marks });
      codes.set(scriptKey, code);
    }
    return code;
  };

  let room = MAX_LENGTH;
  const withinLimit = (write: () => string) => {
    if (room > 0) {
      const code = write();
      room -= code.length;
      if (room >= 0) return code;
    }
    return commentToJava("This file is too long to show all of its code.");
  };

  return {
    project,
    facts,
    screen,
    className,
    isFragment: name.includes("_fragment"),
    logic,
    layout,
    views: layout?.all ?? [],
    drawerViews: (hasDrawer && ownEntry(project.layouts, `_drawer_${layoutName}`)?.all) || [],
    blocks: inHashMapOrder(Object.keys(logic.scripts)).flatMap((key) => logic.scripts[key] ?? []),
    script: (scriptKey) => withinLimit(() => marks.script(scriptKey, codeOf(scriptKey))),
    insteadOfScript: (key, code) => marks.script(key, code),
    withinLimit,
  };
}

function noLogic(javaName: string): ActivityLogic {
  return {
    javaName,
    variables: [],
    lists: [],
    components: [],
    events: [],
    moreBlocks: [],
    scripts: {},
  };
}

/** The names come from the project, so one of them can be `constructor` or the like. */
function ownEntry<Entry>(entries: Record<string, Entry>, name: string): Entry | undefined {
  return Object.hasOwn(entries, name) ? entries[name] : undefined;
}
