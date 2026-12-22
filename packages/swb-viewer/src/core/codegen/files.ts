import type { SwbProject } from "../types";
import { runCommands } from "./apply-commands";
import { endingOf, readAuthorSource } from "./author-files";
import type { CodeCommand } from "./command-comments";
import { collectAppFacts } from "./facts";
import { activityToJava } from "./java/activity";
import { MAX_PACKAGE_NAME, MAX_SCREENS, MAX_SOURCE_FILE } from "./limits";
import type { CodeLanguage, GeneratedFile } from "./types";
import { readCommands } from "./xml/commands";
import { generateLayout } from "./xml/layout";
import { generateManifest } from "./xml/manifest";
import { colorsToXml, stringsToXml, stylesToXml } from "./xml/values";

/**
 * Every source file of the app: the activities, the layouts, the manifest, the values, and the
 * files that the author wrote. The helper classes that Sketchware Pro adds to every app are left
 * out.
 */
export function generateCode(project: SwbProject): GeneratedFile[] {
  const files = new Map<string, GeneratedFile>();
  let room = MAX_TOTAL_SIZE;
  for (const generate of attempt(() => generatedFiles(project)) ?? []) {
    const file = room > 0 ? attempt(generate) : undefined;
    if (!file || file.text === "" || !staysInFolder(file.path)) continue;
    room -= file.text.length;
    files.set(file.path, file);
  }
  // A file of the author takes the place of the generated one, as in the built app.
  for (const file of authorFiles(project)) files.set(file.path, file);
  return [...files.values()];
}

/**
 * How much the generated files can have together, and the author's files too. Real projects stay far
 * below this. It keeps a harmful one from filling the memory.
 */
const MAX_TOTAL_SIZE = 32 * MAX_SOURCE_FILE;

/** One damaged part of a project should not hide all the others. */
function attempt<Result>(action: () => Result): Result | undefined {
  try {
    return action();
  } catch {
    return undefined;
  }
}

/** The names in a project can be anything, also a way out of the folder of the app. */
function staysInFolder(path: string): boolean {
  return !path.split(/[\\/]/).includes("..");
}

function generatedFiles(project: SwbProject): (() => GeneratedFile)[] {
  const activities = project.activities.slice(0, MAX_SCREENS);
  const customViews = project.customViews.slice(0, MAX_SCREENS);
  // Two names of screens can stand for the same class, for example `list` and `List`.
  const javaNames = [...new Set(activities.flatMap(({ javaName }) => javaName ?? []))];
  const facts = collectAppFacts(project);
  const commands: CodeCommand[] = attempt(() => readCommands(project, facts)) ?? [];
  const xmlFile = (generate: () => GeneratedFile) => () => runCommands(generate(), commands);

  return [
    ...javaNames.map((javaName) => () => activityToJava(project, javaName)),
    ...[...activities, ...customViews].map(({ layoutName }) =>
      xmlFile(() => generateLayout(project, layoutName, facts)),
    ),
    xmlFile(() => generateManifest(project, facts)),
    xmlFile(() => valuesFile("styles.xml", stylesToXml(project, facts))),
    xmlFile(() => valuesFile("colors.xml", colorsToXml(project))),
    xmlFile(() => valuesFile("strings.xml", stringsToXml(project))),
  ];
}

function valuesFile(name: string, text: string): GeneratedFile {
  return { path: `app/src/main/res/values/${name}`, language: "xml", text, spans: [] };
}

// ---------------------------------------------------------------------------------------------
// Files of the author

function* authorFiles(project: SwbProject): Generator<GeneratedFile> {
  const packageFolder = project.info.packageName.slice(0, MAX_PACKAGE_NAME).replaceAll(".", "/");
  const javaFolder = `app/src/main/java/${packageFolder}/`;
  const folders = [
    ["data/files/java/", javaFolder],
    ["data/files/resource/", "app/src/main/res/"],
    ["data/files/service/", javaFolder],
    ["data/files/broadcast/", javaFolder],
    ["data/files/assets/", "app/src/main/assets/"],
  ] as const;

  let room = MAX_TOTAL_SIZE;
  for (const [from, to] of folders) {
    for (const { path, size } of project.files.list()) {
      if (!path.startsWith(from) || size > room) continue;
      const text = readAuthorSource(project, path);
      if (text === undefined) continue;
      room -= size;
      const target = to + path.slice(from.length);
      if (!staysInFolder(target)) continue;
      yield { path: target, language: LANGUAGES.get(endingOf(path)) ?? "text", text, spans: [] };
    }
  }
}

const LANGUAGES: ReadonlyMap<string, CodeLanguage> = new Map([
  ["java", "java"],
  ["kt", "kotlin"],
  ["xml", "xml"],
  ["svg", "xml"],
  ["json", "json"],
  ["gradle", "gradle"],
]);
