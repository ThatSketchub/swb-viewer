/** Finds the fonts of a project by name, with the heights that they give to a line of text. */
import type { FontMetrics } from "../../text/layout";
import type { SwbProject } from "../../types";
import { readFontMetrics } from "./font-metrics";

/**
 * The path of the file of a font, or `null` when the project has no such font. `@font/name` and
 * `@drawable/name` are files of the author, and the fonts that blocks use stand in a list.
 */
export function findFont(project: SwbProject, name: string): string | null {
  const { files, resources } = project;
  const inFolder = (folder: string) =>
    ["ttf", "otf"]
      .map((ending) => `data/files/resource/${folder}/${name}.${ending}`)
      .find((path) => files.has(path));
  const listed = resources.fonts.find((font) => font.name === name)?.path;
  return inFolder("font") ?? listed ?? inFolder("drawable") ?? null;
}

const metricsOfProject = new WeakMap<SwbProject, Map<string, FontMetrics | null>>();

/** The heights of a font of the project, or `null` when its file is missing or damaged. */
export function fontMetrics(project: SwbProject, name: string): FontMetrics | null {
  let known = metricsOfProject.get(project);
  if (!known) metricsOfProject.set(project, (known = new Map()));
  let metrics = known.get(name);
  if (metrics === undefined) {
    metrics = readMetrics(project, name);
    known.set(name, metrics);
  }
  return metrics;
}

function readMetrics(project: SwbProject, name: string): FontMetrics | null {
  const path = findFont(project, name);
  try {
    return path === null ? null : readFontMetrics(project.files.bytes(path));
  } catch {
    // The archive can hold a damaged file.
    return null;
  }
}
