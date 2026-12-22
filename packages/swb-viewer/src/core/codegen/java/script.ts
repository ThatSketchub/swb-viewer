/** Turns one script into Java. */
import { SwbError } from "../../errors";
import { listScripts } from "../../logic/scripts";
import type { Block, SwbProject } from "../../types";
import { collectAppFacts } from "../facts";
import { createCodeMarks } from "../marks";
import type { GeneratedText } from "../types";
import { blocksToJava, SCRIPT_TOO_LONG } from "./blocks";
import { finishJava } from "./finish";

/** The Java code of one script, for example of `button1_onClick` in `MainActivity.java`. */
export function scriptToJava(
  project: SwbProject,
  javaName: string,
  scriptKey: string,
): GeneratedText {
  const blocks = blocksOfScript(project, javaName, scriptKey);
  if (blocks.length === 0) return { text: "", spans: [] };

  const screen = project.activities.find((activity) => activity.javaName === javaName);
  const className = screen?.className || javaName.replace(/\.java$/, "");
  const isFragment = screen?.name.includes("_fragment") ?? false;
  const facts = collectAppFacts(project);
  const marks = createCodeMarks();
  const code = blocksToJava(blocks, { project, facts, className, scriptKey, marks });
  const finished = finishJava(code, marks, { className, isFragment, facts });
  return finished ?? { text: SCRIPT_TOO_LONG, spans: [] };
}

function blocksOfScript(project: SwbProject, javaName: string, scriptKey: string): Block[] {
  const logic = Object.hasOwn(project.logic, javaName) ? project.logic[javaName] : undefined;
  if (!logic) {
    throw new SwbError("missing-file", `The project has no activity with the name ${javaName}.`);
  }
  if (Object.hasOwn(logic.scripts, scriptKey)) return logic.scripts[scriptKey]!;
  // The project has no entry for an event without blocks.
  if (listScripts(logic).some(({ key }) => key === scriptKey)) return [];
  throw new SwbError("missing-file", `${javaName} has no script with the name ${scriptKey}.`);
}
