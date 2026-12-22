/** Files that the author added to the project or changed by hand. */
import type { ProjectFiles, SwbProject } from "../types";
import { MAX_AUTHOR_FILE, MAX_SOURCE_FILE } from "./limits";

const PATHS_BY_PROJECT = new WeakMap<ProjectFiles, ReadonlyMap<string, string>>();

/**
 * The text of a file, or `undefined` when it is missing, damaged or too large.
 *
 * The storage of a phone does not tell upper case from lower case, and Sketchware Pro itself writes
 * the name of the folder `data/Injection` in both ways.
 */
export function readAuthorFile({ files }: SwbProject, path: string): string | undefined {
  const found = files.has(path) ? path : pathsInLowerCase(files).get(path.toLowerCase());
  if (found === undefined || (files.size(found) ?? 0) > MAX_AUTHOR_FILE) return undefined;
  try {
    return files.text(found);
  } catch {
    return undefined;
  }
}

/** The paths of a project as they are written there, by their version in lower case. */
function pathsInLowerCase(files: ProjectFiles): ReadonlyMap<string, string> {
  const known = PATHS_BY_PROJECT.get(files);
  if (known) return known;
  const paths = new Map(files.list().map(({ path }) => [path.toLowerCase(), path]));
  PATHS_BY_PROJECT.set(files, paths);
  return paths;
}

/** Files that never hold a text. The others have to be opened to find out. */
const BINARY_ENDINGS: ReadonlySet<string> = new Set(
  "png jpg jpeg webp gif bmp ico ttf otf mp3 mp4 ogg wav class dex jar aar so zip apk pdf".split(
    " ",
  ),
);

/**
 * The text of a file that goes into the app as it is, or `undefined` when it is missing, damaged,
 * binary or too large.
 */
export function readAuthorSource({ files }: SwbProject, path: string): string | undefined {
  const size = files.size(path);
  if (size === undefined || size > MAX_SOURCE_FILE) return undefined;
  if (BINARY_ENDINGS.has(endingOf(path))) return undefined;
  let bytes: Uint8Array;
  try {
    bytes = files.bytes(path);
  } catch {
    return undefined;
  }
  return bytes.includes(0) ? undefined : new TextDecoder().decode(bytes).replace(/\r\n?/g, "\n");
}

/** What comes after the last dot, for example `xml`. */
export function endingOf(path: string): string {
  return path.slice(path.lastIndexOf(".") + 1).toLowerCase();
}
