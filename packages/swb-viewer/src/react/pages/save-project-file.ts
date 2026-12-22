import type { SwbProject } from "../../core/types";
import { saveFile } from "../state/files";

/** Saves a file of the project on the device. A damaged file cannot be unpacked, and that is said. */
export function saveProjectFile(
  project: SwbProject,
  path: string,
  name: string,
  showNotice: (text: string) => void,
): void {
  try {
    saveFile(name, project.files.bytes(path), "application/octet-stream");
  } catch {
    showNotice("This file is damaged and cannot be saved. The other files still work.");
  }
}
