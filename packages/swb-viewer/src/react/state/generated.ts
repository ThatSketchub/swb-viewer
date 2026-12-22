/** Keeps generated code, because every page of the viewer asks for the same files again. */
import {
  activityToJava,
  generateCode,
  layoutToXml,
  scriptToJava,
  type GeneratedFile,
  type GeneratedText,
} from "../../core/codegen";
import type { SwbProject } from "../../core/types";

const caches = new WeakMap<SwbProject, Map<string, GeneratedText>>();

function keep<T extends GeneratedText>(project: SwbProject, key: string, make: () => T): T {
  let cache = caches.get(project);
  if (!cache) caches.set(project, (cache = new Map()));
  let result = cache.get(key) as T | undefined;
  if (!result) cache.set(key, (result = make()));
  return result;
}

/** The Java code of one script. */
export function javaOfScript(project: SwbProject, javaName: string, key: string): GeneratedText {
  return keep(project, `script ${javaName} ${key}`, () => scriptToJava(project, javaName, key));
}

/** The Java file of a screen. */
export function javaOfActivity(project: SwbProject, javaName: string): GeneratedFile {
  return keep(project, `java ${javaName}`, () => activityToJava(project, javaName));
}

/** The XML file of a layout. */
export function xmlOfLayout(project: SwbProject, layoutName: string): GeneratedFile {
  return keep(project, `xml ${layoutName}`, () => layoutToXml(project, layoutName));
}

const sources = new WeakMap<SwbProject, GeneratedFile[]>();

/** Every source file of the app. */
export function sourceFiles(project: SwbProject): GeneratedFile[] {
  let files = sources.get(project);
  if (!files) sources.set(project, (files = generateCode(project)));
  return files;
}
