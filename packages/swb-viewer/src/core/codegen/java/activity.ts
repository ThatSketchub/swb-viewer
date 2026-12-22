/** Writes the Java file of an activity, in the way that Sketchware Pro shows it as source code. */
import { SwbError } from "../../errors";
import { activityClassName } from "../../parse/parse-project";
import type { SwbProject } from "../../types";
import { readAuthorFile } from "../author-files";
import { createCodeMarks, withoutMarks } from "../marks";
import type { GeneratedFile } from "../types";
import { activityResultMethod } from "./activity/activity-result";
import { classesForLists } from "./activity/adapters";
import { runCommandBlocks } from "./activity/command-blocks";
import { eventCode } from "./activity/events";
import { fieldGroups } from "./activity/fields";
import { importNames } from "./activity/imports";
import { firstScriptMethod, initializeMethod } from "./activity/initialize";
import { lifecycleCode, TAB_TITLE_METHOD } from "./activity/lifecycle";
import { moreBlockMethods } from "./activity/more-blocks";
import { OLD_METHODS } from "./activity/old-methods";
import { createMethods } from "./activity/on-create";
import { createActivityScope, type ActivityScope } from "./activity/scope";
import { commentToJava } from "./blocks/comments";
import { finishJava } from "./finish";

/** The whole Java file of an activity, for example of `MainActivity.java`. */
export function activityToJava(project: SwbProject, javaName: string): GeneratedFile {
  if (!project.activities.some((activity) => activity.javaName === javaName)) {
    throw new SwbError("missing-file", `The project has no activity with the name ${javaName}.`);
  }
  const packageFolder = project.info.packageName.split(".").join("/");
  const path = `app/src/main/java/${packageFolder}/${javaName}`;
  const marks = createCodeMarks();
  const scope = createActivityScope(project, javaName, marks);
  if (!scope) return { path, language: "java", text: "", spans: [] };

  const finished = finishJava(writeActivity(scope), marks, scope);
  if (!finished) {
    const text = commentToJava("This file is too long to be shown.");
    return { path, language: "java", text, spans: [] };
  }
  return runCommandBlocks({ path, language: "java", ...finished });
}

/** Everything from the package to the last bracket, without indentation. */
function writeActivity(scope: ActivityScope): string {
  const { project, className } = scope;
  const events = eventCode(scope);
  const lifecycle = lifecycleCode(scope);

  return [
    `package ${project.info.packageName};`,
    "",
    ...launcherImport(scope),
    ...importNames(scope, events.imports).map((name) => `import ${name};`),
    ...(lifecycle.imports === null ? [] : [lifecycle.imports]),
    "",
    `public class ${className} extends ${superclass(scope)} {`,
    ...fieldGroups(scope).flatMap((group) => ["", ...group.filter((field) => field !== "")]),
    "",
    ...createMethods(scope),
    "",
    ...initializeMethod(scope, events),
    "",
    ...firstScriptMethod(scope),
    ...activityResultMethod(scope),
    ...events.classes.flatMap((code) => ["", code]),
    ...methodsAndAdapters(scope, lifecycle.methods),
    ...(hasOldMethods(scope) ? OLD_METHODS : []),
    "}",
    "",
  ].join("\n");
}

function methodsAndAdapters(scope: ActivityScope, lifecycleMethods: string): string[] {
  // An author can also type this method into the script of another event.
  const hasTabTitles = withoutMarks(lifecycleMethods).includes(TAB_TITLE_METHOD);
  const moreBlocks = moreBlockMethods(scope).join("\n\n\n");
  const adapters = classesForLists(scope, hasTabTitles).join("\n\n");
  // Two empty lines stand between two more blocks, but none before the first one.
  return [
    ...(lifecycleMethods === "" ? [] : ["", lifecycleMethods]),
    ...(moreBlocks === "" ? [] : [...(lifecycleMethods === "" ? [""] : []), moreBlocks]),
    ...(lifecycleMethods !== "" && moreBlocks === "" ? [] : [""]),
    ...(adapters === "" ? [] : [adapters]),
  ];
}

function superclass({ screen: { name }, facts }: ActivityScope): string {
  if (name.includes("_bottomdialog_fragment")) {
    return facts.usesAppCompat ? "BottomSheetDialogFragment" : "/* Enable AppCompat to use it */";
  }
  if (name.includes("_dialog_fragment")) return "DialogFragment";
  if (name.includes("_fragment")) return "Fragment";
  return facts.usesAppCompat ? "AppCompatActivity" : "Activity";
}

/** The author can pick another activity that the app starts with. */
function launcherImport({ project, className }: ActivityScope): string[] {
  if (className !== "MainActivity") return [];
  const saved = readAuthorFile(project, "data/Injection/androidmanifest/activity_launcher.txt");
  const name = saved !== undefined && !/[ .]/.test(saved) ? saved : "main";
  const launcher = activityClassName(name);
  return launcher === "MainActivity" ? [] : [`import ${project.info.packageName}.${launcher};`];
}

function hasOldMethods({ project, isFragment }: ActivityScope): boolean {
  return !isFragment && (project.settings.disable_old_methods ?? "true") !== "true";
}
