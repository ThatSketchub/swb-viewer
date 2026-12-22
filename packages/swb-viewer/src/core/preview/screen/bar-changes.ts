/** Reads what the code of a screen does to its bars when it opens. */
import { scriptToJava } from "../../codegen/java/script";
import type { ScreenFile, SwbProject } from "../../types";
import { openingScripts } from "./opening-scripts";

/** What the code of a screen changes about its bars when it opens. */
export interface BarChanges {
  /** Each of these is `null` when the code does not say anything about it. */
  title: string | null;
  statusBarColor: string | null;
  hidesToolbar: boolean;
  hidesBackButton: boolean;
}

/** Longer code is not searched. */
const MAX_CODE = 200_000;

/** Looks at the code that runs before anybody sees the screen, whatever blocks it comes from. */
export function readBarChanges(project: SwbProject, screen: ScreenFile | undefined): BarChanges {
  const changes: BarChanges = {
    title: null,
    statusBarColor: null,
    hidesToolbar: false,
    hidesBackButton: false,
  };
  const { javaName } = screen ?? {};
  if (!javaName) return changes;
  for (const script of openingScripts(project.logic[javaName])) {
    readCode(scriptToJava(project, javaName, script).text.slice(0, MAX_CODE), changes);
  }
  return changes;
}

function readCode(script: string, changes: BarChanges): void {
  // Authors often keep old lines as comments.
  const code = script.replace(/^[ \t]*\/\/.*/gm, "");
  changes.title ??= readTitle(code);
  changes.statusBarColor ??= readStatusBarColor(code);
  changes.hidesToolbar = hidesToolbar(code) ?? changes.hidesToolbar;
  changes.hidesBackButton ||= /\bsetDisplayHomeAsUpEnabled\(\s{0,9}false\b/.test(code);
}

/** The title of the screen, and not the one of a dialog. It is written like a text resource. */
function readTitle(code: string): string | null {
  const match =
    /(?:^|[^\w.]|\b(?:get(?:Support)?ActionBar\(\)\s{0,99}|_toolbar|this)\.)setTitle\(\s{0,9}"((?:[^"\\\n]|\\.){0,200})"\s{0,9}\)/.exec(
      code,
    );
  return match?.[1] ?? null;
}

/** What the last line about the toolbar does with it, or `null` when there is no such line. */
function hidesToolbar(code: string): boolean | null {
  const last = [
    ...code.matchAll(
      /\bget(?:Support)?ActionBar\s{0,9}\(\)\s{0,99}\.\s{0,9}(hide|show)\s{0,9}\(|\b_(?:toolbar|app_bar)\s{0,9}\.\s{0,9}setVisibility\s{0,9}\([^;\n]{0,99}\b(GONE|VISIBLE)\b/g,
    ),
  ].at(-1);
  return last ? last[1] === "hide" || last[2] === "GONE" : null;
}

function readStatusBarColor(code: string): string | null {
  const match =
    /\bsetStatusBarColor\(\s{0,9}(?:Color\.parseColor\(\s{0,9}"(#[\da-f]{3,8})"|0x([\da-f]{8})\b)/i.exec(
      code,
    );
  return match && (match[1] ?? `#${match[2]}`);
}
