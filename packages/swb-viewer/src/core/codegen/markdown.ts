import type { SwbProject } from "../types";
import { generateCode } from "./files";
import type { CodeLanguage, GeneratedFile } from "./types";

/** The whole project as one Markdown document, made for people and for AI tools to read. */
export function projectToMarkdown(project: SwbProject): string {
  const { info, resources } = project;
  const parts = [
    `# ${plain(info.appName || info.projectName || "Sketchware project")}`,
    "This is the code of an Android app that was made with Sketchware. It was written from the " +
      "blocks and the layouts in the project file, so it shows what the app does, but it is not " +
      "meant to be compiled. Classes that Sketchware adds to every app, such as " +
      "`SketchwareUtil`, are left out.",
    list([
      ["Package", code(info.packageName)],
      ["Version", plain([info.versionName, info.versionCode && `(${info.versionCode})`].join(" "))],
      ["Screens", project.activities.map(({ name, className }) => screen(name, className))],
      ["Custom views", names(project.customViews)],
      ["Libraries", libraries(project)],
      ["Images", names(resources.images)],
      ["Sounds", names(resources.sounds)],
      ["Fonts", names(resources.fonts)],
    ]),
  ];
  for (const file of generateCode(project)) parts.push(`## ${code(file.path)}`, content(file));
  return `${parts.filter((part) => part !== "").join("\n\n")}\n`;
}

const ASSETS_FOLDER = "app/src/main/assets/";
/** In bytes. Longer assets are mostly libraries and data, and they would hide the code of the app. */
const LONGEST_ASSET = 50_000;

function content({ path, text, language }: GeneratedFile): string {
  if (path.startsWith(ASSETS_FOLDER)) {
    const size = new TextEncoder().encode(text).length;
    if (size > LONGEST_ASSET) {
      const kilobytes = Math.round(size / 1000);
      return `This file has ${kilobytes} kB, so its text is not here. The ZIP file with the code has it.`;
    }
  }
  return fenced(text, language);
}

function list(entries: [string, string | string[]][]): string {
  return entries
    .map(([name, value]) => [name, Array.isArray(value) ? value.join(", ") : value.trim()])
    .filter(([, value]) => value !== "")
    .map(([name, value]) => `- ${name}: ${value}`)
    .join("\n");
}

function screen(name: string, className: string | null): string {
  return className ? `${code(name)} (${code(className)})` : code(name);
}

function names(entries: readonly { name: string }[]): string[] {
  return entries.map((entry) => code(entry.name));
}

function libraries({ libraries: used, localLibraries }: SwbProject): string[] {
  const own = [
    used.compat.enabled && "AppCompat and Design",
    used.firebase.enabled && "Firebase",
    used.admob.enabled && "AdMob",
    used.googleMap.enabled && "Google Maps",
  ];
  return [...own.filter((name) => name !== false), ...names(localLibraries)];
}

/** Text that stays on one line and has no special meaning in Markdown. */
function plain(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .replace(/[\\`*_[\]<>#]/g, "\\$&")
    .trim();
}

/** A name or path that can be copied as it is. Only line breaks and the like become spaces. */
function code(text: string): string {
  if (text.trim() === "") return "";
  const line = text.replace(/\s/g, " ");
  const ticks = "`".repeat(longestRowOfTicks(line) + 1);
  const space = ticks.length > 1 ? " " : "";
  return `${ticks}${space}${line}${space}${ticks}`;
}

/** The fence has to be longer than any other one inside the text. */
function fenced(text: string, language: CodeLanguage): string {
  const fence = "`".repeat(Math.max(3, longestRowOfTicks(text) + 1));
  return `${fence}${language}\n${withoutLineBreaksAtEnd(text)}\n${fence}`;
}

function longestRowOfTicks(text: string): number {
  let longest = 0;
  for (const [ticks] of text.matchAll(/`+/g)) longest = Math.max(longest, ticks.length);
  return longest;
}

function withoutLineBreaksAtEnd(text: string): string {
  let end = text.length;
  while (text[end - 1] === "\n") end--;
  return text.slice(0, end);
}
