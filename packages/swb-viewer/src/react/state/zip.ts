import { strToU8, zipSync } from "fflate";

import type { GeneratedFile } from "../../core/codegen";

/** The most bytes that a name in an archive can have. */
const LONGEST_PATH = 0xffff;

/**
 * Packs text files into an archive. Two files with the same path get different names. Files whose
 * path is too long for an archive are left out and counted.
 */
export function zipText(files: readonly GeneratedFile[]): { bytes: Uint8Array; leftOut: number } {
  const content = new Map<string, Uint8Array>();
  let leftOut = 0;
  for (const { path, text } of files) {
    let free = path;
    for (let count = 2; content.has(free); count++) free = `${path} (${count})`;
    if (strToU8(free).length > LONGEST_PATH) leftOut++;
    else content.set(free, strToU8(text));
  }
  return { bytes: zipSync(Object.fromEntries(content)), leftOut };
}
