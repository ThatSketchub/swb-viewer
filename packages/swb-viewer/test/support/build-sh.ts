/**
 * Builds the bytes of a `.sh`, the file that Sketchub exports a project to. It is a zip file and not
 * a shell script. The files in it have numbers, and a list tells their names:
 *
 *     /temp/index.json   {"data":"[{\"name\":\"logic\",\"id\":\"0\",\"type\":\"data\"}, …]", …}
 *     /temp/0            the file `data/logic`
 *     /temp/1/…          the files in the folder `data/files`
 */
import { encryptFiles, swbFiles, type SwbDescription, type SwbFiles } from "./build-swb";
import { buildZip, type ZipFileDescription } from "./build-zip";

export interface ShOptions {
  /** Older versions of Sketchub write `temp//0` instead of `/temp/0`. */
  isOld?: boolean;
}

export function buildSh(description: SwbDescription, options?: ShOptions): Uint8Array {
  return packSh(swbFiles(description), options);
}

/** Encrypts the files that Sketchware encrypts, and packs everything like Sketchub. */
export function packSh(files: SwbFiles, { isOld = false }: ShOptions = {}): Uint8Array {
  const items: { name: string; id: string; type: string }[] = [];
  const addItem = (name: string, type: string): string => {
    const id = String(items.length);
    items.push({ name, id, type });
    return id;
  };

  const packed: ZipFileDescription[] = [];
  const pack = (path: string, content: string | Uint8Array) => {
    const name = `${isOld ? "temp//" : "/temp/"}${path}`;
    packed.push({ name, content, method: "deflated", sizesBehindContent: true });
  };

  const folders = new Map<string, string>();
  for (const [path, content] of Object.entries(encryptFiles(files))) {
    const [top, second = "", ...rest] = path.split("/");
    if (path === "project") {
      pack(addItem(path, "project"), content);
    } else if (top === "data" && rest.length === 0) {
      pack(addItem(second, "data"), content);
    } else if (top === "data") {
      const id = folders.get(second) ?? addItem(second, "dir");
      folders.set(second, id);
      pack([id, ...rest].join("/"), content);
    } else if (top === "resources") {
      // Only the name of the file is kept, also when it was in a folder of its own.
      pack(addItem(rest.at(-1)!, second), content);
    }
    // Everything else stays behind, such as the libraries that the author added.
  }
  const user = isOld ? { uid: "1" } : { id: "1" };
  pack("index.json", JSON.stringify({ data: JSON.stringify(items), ...user, version: "368" }));
  return buildZip(packed);
}
