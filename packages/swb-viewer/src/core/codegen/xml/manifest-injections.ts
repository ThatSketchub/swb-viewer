/** What authors can add to the manifest of their app, from the files in `data/Injection`. */
import { isObject, parseJson } from "../../parse/json";
import type { SwbProject } from "../../types";
import { readAuthorFile } from "../author-files";
import { javaTrim } from "../java-text";
import { MAX_ADDITIONS } from "../limits";

interface NamedText {
  name: string;
  value: string;
}

/** What an author added to the manifest. */
export interface ManifestInjections {
  /** Attributes for the application, one entry for each activity, and permissions. */
  attributes: NamedText[];
  /** The screen that the app starts with, for example `main`. */
  launcher: string;
  /** XML that goes inside an activity. */
  activityComponents: NamedText[];
  /** XML that goes to the end of the application. */
  appComponents: string;
}

/** Reads the additions from the files of the project. */
export function readManifestInjections(project: SwbProject): ManifestInjections {
  const read = (name: string) =>
    readAuthorFile(project, `data/Injection/androidmanifest/${name}`) ?? "";
  const launcher = readAuthorFile(project, "data/Injection/androidmanifest/activity_launcher.txt");
  return {
    attributes: namedTexts(read("attributes.json")),
    launcher: launcher === undefined || /[ .]/.test(launcher) ? "main" : launcher,
    activityComponents: namedTexts(read("activities_components.json")),
    appComponents: read("app_components.txt"),
  };
}

function namedTexts(json: string): NamedText[] {
  const list = parseJson(json);
  if (!Array.isArray(list)) return [];
  return list
    .slice(0, MAX_ADDITIONS)
    .filter(isObject)
    .filter((entry): entry is Record<string, string> => {
      return typeof entry.name === "string" && typeof entry.value === "string";
    })
    .map(({ name = "", value = "" }) => ({ name, value }));
}

/** Entries with this name count for every screen. */
const EVERY_SCREEN = "_apply_for_all_activities";

/** The attributes for the class of a screen, also the ones for every screen. */
export function attributesForScreen(
  { attributes }: ManifestInjections,
  className: string,
): string[] {
  return attributes
    .filter(({ name }) => name === className || name === EVERY_SCREEN)
    .map(({ value }) => value);
}

/** The attributes that have this name in the project, for example `_application_attrs`. */
export function attributesNamed({ attributes }: ManifestInjections, wanted: string): string[] {
  return attributes.filter(({ name }) => name === wanted).map(({ value }) => value);
}

/** More text than this cannot come from an author, and it would take long to show. */
const MAX_ADDED_TEXT = 1024 * 1024;

/**
 * Puts the author's components into the printed manifest. Sketchware Pro does this line by line, so
 * the text goes where the closing tag of an activity is, without any indentation.
 */
export function addComponents(manifest: string, injections: ManifestInjections): string {
  const lines = manifest.trimEnd().split("\n");
  let addedText = 0;

  for (const { name, value } of injections.activityComponents) {
    if (javaTrim(value) === "") continue;
    for (const nameLine of activityNameLines(lines, name)) {
      addedText += value.length;
      if (addedText > MAX_ADDED_TEXT) break;
      addToActivity(lines, nameLine, value);
    }
  }

  const lastComponentLine = lines.length - 3;
  if (javaTrim(injections.appComponents) !== "" && lastComponentLine >= 0) {
    lines[lastComponentLine] += `\n${injections.appComponents}`;
  }
  return lines.join("\n");
}

/** The lines with the name of an activity, for every activity whose name contains `name`. */
function activityNameLines(lines: readonly string[], name: string): number[] {
  const found: number[] = [];
  for (let at = 3; at < lines.length; at++) {
    const line = lines[at]!;
    if (!lines[at - 1]!.includes("<activity")) continue;
    if (line.includes('android:name="') && line.includes(name)) found.push(at);
  }
  return found;
}

/** Adds text to the end of an activity, which is right before the next component starts. */
function addToActivity(lines: string[], nameLine: number, value: string): void {
  let next = nameLine;
  while (next < lines.length && !/^\t\t<[A-Za-z_-]+$/.test(lines[next]!)) next++;
  if (next >= lines.length) return;

  const lastLine = lines[next - 1]!;
  const shortEnd = ['"/>', '" />'].find((end) => lastLine.includes(end));
  if (shortEnd) {
    lines[next - 1] = `${lastLine.replaceAll(shortEnd, '">')}\n${value}\n</activity>`;
  } else {
    lines[next - 2] += `\n${value}`;
  }
}
