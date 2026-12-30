import { damagedArchive, damagedFile, megabytes, SwbError, tooLargeArchive } from "../errors";
import { isObject, parseJson, text } from "../parse/json";
import type { ProjectFileEntry, ProjectFiles } from "../types";
import { decryptAesCbc } from "./aes";
import { crc32, looksLikeZip, readZip, type ZipEntry, type ZipLimits } from "./zip";

/** How large a project may be. A larger one is refused before it can fill up the memory. */
export interface OpenLimits extends ZipLimits {
  /** The most bytes that the project file may have, both as it is and with all files unpacked. */
  maxArchiveSize: number;
  /** The most bytes that one file inside the project may have. */
  maxFileSize: number;
}

export const DEFAULT_LIMITS: OpenLimits = {
  maxArchiveSize: 512 * 1024 * 1024,
  maxEntries: 50_000,
  maxFileSize: 64 * 1024 * 1024,
};

/** The most bytes that `project` and each file directly in `data` may have. */
const MAX_DATA_FILE_SIZE = 16 * 1024 * 1024;

/** Sketchware encrypts these six files. The key is the same for every project, and so is the IV. */
const ENCRYPTED = new Set([
  "project",
  "data/file",
  "data/view",
  "data/logic",
  "data/resource",
  "data/library",
]);
const KEY = new TextEncoder().encode("sketchwaresecure");

/** The files that the model of a project is read from. */
const MODEL_FILES = new Set([
  ...ENCRYPTED,
  "data/view_root",
  "data/custom_blocks",
  "data/permission",
  "data/local_library",
  "data/project_config",
  "data/build_config",
]);

const RESOURCE_FOLDERS = new Set(["icons", "images", "sounds", "fonts"]);

/** Sketchub numbers the files that it exports, and keeps their names in this list. */
const SKETCHUB_LIST = "temp/index.json";

const utf8 = new TextDecoder("utf-8");
const strictUtf8 = new TextDecoder("utf-8", { fatal: true });

/** The files of an opened archive, with what the archive tells about their condition. */
export interface OpenedArchive extends ProjectFiles {
  /** Whether the model is read from this file although its checksum was wrong when it was read. */
  isDamaged(path: string): boolean;
}

/** A file with its cleaned path. */
type PathEntry = readonly [path: string, entry: ZipEntry];

/**
 * Opens a `.swb` file from Sketchware Pro, a `.sh` file from Sketchub, or one of the other archives
 * that projects were shared in. What is inside tells them apart, because many have another ending.
 */
export function openArchive(data: Uint8Array, limits: OpenLimits = DEFAULT_LIMITS): OpenedArchive {
  return openAtDepth(data, limits, 0);
}

function openAtDepth(data: Uint8Array, limits: OpenLimits, depth: number): OpenedArchive {
  if (data.length > limits.maxArchiveSize) throw tooLargeArchive(limits.maxArchiveSize);
  if (!looksLikeZip(data)) throw notAnArchive(data);

  const entries: PathEntry[] = [];
  let unpackedSize = 0;
  for (const entry of readZip(data, limits)) {
    // Many entries can share the same packed bytes, so the size of the archive says little.
    unpackedSize += entry.size;
    const path = cleanPath(entry.name);
    if (path !== null) entries.push([path, entry]);
  }
  if (unpackedSize > limits.maxArchiveSize) {
    throw new SwbError(
      "too-large",
      "The files in this archive are too large to be opened. " +
        `The limit for all of them together is ${megabytes(limits.maxArchiveSize)}.`,
    );
  }

  // Sketchware Pro only opens the first of these layouts, so it goes before the others.
  const files =
    fromProjectFolder(entries) ?? fromSketchubExport(entries) ?? fromDeviceFolders(entries);
  if (files) return new ArchiveFiles(uniqueFiles(files), limits);

  // Somebody zipped the project file itself. A .zip file next to it is something else.
  const projects = projectFilesIn(entries);
  const inner = projects.length > 0 ? projects : entries.filter(([path]) => /\.zip$/i.test(path));
  if (inner.length === 1 && depth === 0) {
    return openAtDepth(inner[0]![1].read(), limits, depth + 1);
  }
  throw notAProject(entries, projects.length);
}

/** The files that have the ending of a project. A `.swb` goes first, because it holds the most. */
function projectFilesIn(entries: readonly PathEntry[]): PathEntry[] {
  const backups = entries.filter(([path]) => /\.swb$/i.test(path));
  if (backups.length > 0) return backups;
  // Most .sh files are shell scripts, and only what is inside tells them apart.
  return entries.filter(
    ([path, entry]) => /\.sh(?:-zip)?$/i.test(path) && looksLikeZip(entry.read()),
  );
}

const WHAT_TO_OPEN = "Open a .swb file from Sketchware Pro or a .sh file from Sketchub.";

function notAnArchive(data: Uint8Array): SwbError {
  if (data.length === 0) {
    return new SwbError(
      "not-an-archive",
      "This file is empty. Download it again, or make a new backup of the project.",
    );
  }
  const start = utf8.decode(data.subarray(0, 256)).trimStart();
  if (/^<(?:!doctype html|html|head)\b/i.test(start)) {
    return new SwbError(
      "not-an-archive",
      "This is a web page, not a Sketchware project. Open the project file itself.",
    );
  }
  if (start.startsWith("#!")) {
    return new SwbError(
      "not-an-archive",
      "This is a shell script, not a Sketchware project. " +
        "Only .sh files from Sketchub can be opened here.",
    );
  }
  return new SwbError("not-an-archive", `This is not a Sketchware project. ${WHAT_TO_OPEN}`);
}

function notAProject(entries: readonly PathEntry[], projectCount: number): SwbError {
  const paths = new Set(entries.map(([path]) => path));
  if (paths.has("AndroidManifest.xml") && paths.has("classes.dex")) {
    return new SwbError(
      "not-a-project",
      `This is an Android app (APK), not a Sketchware project. ${WHAT_TO_OPEN}`,
    );
  }
  return new SwbError(
    "not-a-project",
    projectCount > 1
      ? "This archive holds more than one project. Unpack it and open one of them."
      : `There is no Sketchware project inside this file. ${WHAT_TO_OPEN}`,
  );
}

/**
 * Refuses two files with the same name. The phone would keep one of them, and nobody could tell
 * which. Phones store shared files without a difference between upper and lower case.
 */
function uniqueFiles(files: readonly PathEntry[]): Map<string, ZipEntry> {
  const names = new Set(files.map(([path]) => path.toLowerCase()));
  if (names.size < files.length) {
    throw new SwbError(
      "damaged",
      "This archive holds two files with the same name, so it is not clear what belongs to the " +
        "project. Make a new backup of it.",
    );
  }
  return new Map(files);
}

/** Returns `null` for a name that would leave the project folder. */
function cleanPath(name: string): string | null {
  const parts: string[] = [];
  for (const part of name.split(/[\\/]+/)) {
    if (part === "" || part === ".") continue;
    if (part !== "..") parts.push(part);
    else if (parts.pop() === undefined) return null;
  }
  return parts.length === 0 ? null : parts.join("/");
}

/** The usual layout, also when the whole project is inside a folder. */
function fromProjectFolder(entries: readonly PathEntry[]): PathEntry[] | null {
  const folder = findProjectFolder(entries);
  if (folder === null) return null;

  const files: PathEntry[] = [];
  for (const [path, entry] of entries) {
    if (!path.startsWith(folder)) continue;
    const inside = path.slice(folder.length);
    const top = inside.split("/", 1)[0]!;
    // One old layout has the resources next to `data` and not in `resources`.
    if (RESOURCE_FOLDERS.has(top)) files.push([`resources/${inside}`, entry]);
    else if (inside === "icon.png") files.push(["resources/icons/icon.png", entry]);
    else files.push([inside, entry]);
  }
  return files;
}

/** Returns an empty text when the project is not inside a folder. */
function findProjectFolder(entries: readonly PathEntry[]): string | null {
  const isSketchubExport = entries.some(([path]) => path === SKETCHUB_LIST);
  let folder: string | null = null;
  for (const [path] of entries) {
    if (path === "project") return "";
    // Such a file can be one that the author made, in a folder that Sketchub has numbered.
    if (isSketchubExport && path.startsWith("temp/")) continue;
    const match = /^(.*\/)?data\/(?:logic|view|file)$/.exec(path);
    if (!match) continue;
    const found = match[1] ?? "";
    if (folder === null || found.length < folder.length) folder = found;
  }
  return folder;
}

/** A copy of the `.sketchware` folder of a phone, cut down to one project. */
function fromDeviceFolders(entries: readonly PathEntry[]): PathEntry[] | null {
  let root: string | null = null;
  let id = "";
  for (const [path] of entries) {
    const match = /^(.*\/)?data\/(\d+)\/(?:logic|view|file)$/.exec(path);
    if (match) {
      root = match[1] ?? "";
      id = match[2]!;
      break;
    }
  }
  if (root === null) return null;

  const folders: [from: string, to: string][] = [
    [`${root}data/${id}/`, "data/"],
    [`${root}mysc/list/${id}/`, ""],
    [`${root}libs/local_libs/`, "local_libs/"],
    ...[...RESOURCE_FOLDERS].map((kind): [string, string] => [
      `${root}resources/${kind}/${id}/`,
      `resources/${kind}/`,
    ]),
  ];
  const files: PathEntry[] = [];
  for (const [path, entry] of entries) {
    const folder = folders.find(([from]) => path.startsWith(from));
    if (folder) files.push([folder[1] + path.slice(folder[0].length), entry]);
  }
  return files;
}

/**
 * An export from Sketchub, usually with the ending `.sh` or `.zip`. The list says for every number
 * which name the file has, and where Sketchub puts it when somebody imports the project.
 */
function fromSketchubExport(entries: readonly PathEntry[]): PathEntry[] | null {
  const index = entries.find(([path]) => path === SKETCHUB_LIST)?.[1];
  if (!index) return null;
  checkDataFileSize(SKETCHUB_LIST, index.size);

  const list = index.read();
  if (crc32(list) !== index.checksum) throw damagedArchive();
  const parsed = parseJson(utf8.decode(list));
  const data = isObject(parsed) ? parsed.data : null;
  const items = typeof data === "string" ? parseJson(data) : data;
  if (parsed === undefined || items === undefined) throw damagedArchive();
  if (!Array.isArray(items)) return null;

  // `temp/4` is a file, and `temp/4/java/Dates.java` is a file in a folder that was saved as 4.
  const numbered = new Map<string, [inside: string, entry: ZipEntry][]>();
  for (const [path, entry] of entries) {
    const match = /^temp\/([^/]+)(\/.*)?$/.exec(path);
    if (!match) continue;
    const group = numbered.get(match[1]!);
    if (group) group.push([match[2] ?? "", entry]);
    else numbered.set(match[1]!, [[match[2] ?? "", entry]]);
  }

  const files: PathEntry[] = [];
  const names = new Set<string>();
  let hasProject = false;
  for (const item of items as unknown[]) {
    if (!isObject(item)) continue;
    const { name, type } = item;
    const id = text(item.id);
    if (typeof name !== "string" || typeof type !== "string") continue;

    let target = name;
    if (type === "data" || type === "dir") target = `data/${name}`;
    else if (RESOURCE_FOLDERS.has(type)) target = `resources/${type}/${name}`;
    const path = cleanPath(target);
    if (path === null) continue;

    for (const [inside, entry] of numbered.get(id) ?? []) {
      // After an export that did not come to its end, its files are still there in the next one.
      if ((inside !== "") !== (type === "dir")) continue;
      // Sketchub forgets the folders of the resources, so the sizes of an app icon can all have the
      // same name. An import gives the name to the first of them.
      const lowerName = (path + inside).toLowerCase();
      if (RESOURCE_FOLDERS.has(type) && names.has(lowerName)) continue;
      names.add(lowerName);
      files.push([path + inside, entry]);
      if (/^(?:project|data\/(?:logic|view|file))$/.test(path + inside)) hasProject = true;
    }
    // Every number belongs to one file, so a longer list cannot make this slow.
    numbered.delete(id);
  }
  return hasProject ? files : null;
}

function checkDataFileSize(path: string, size: number): void {
  if (size > MAX_DATA_FILE_SIZE) throw tooLargeFile(path, MAX_DATA_FILE_SIZE);
}

function tooLargeFile(path: string, maxSize: number): SwbError {
  return new SwbError(
    "too-large",
    `This project cannot be opened, because ${path} is too large. ` +
      `The limit for this file is ${megabytes(maxSize)}.`,
  );
}

/** Puts `screen9.png` in front of `screen10.png`. */
const { compare: compareNames } = new Intl.Collator("en", { numeric: true });

class ArchiveFiles implements OpenedArchive {
  readonly #entries: Map<string, ZipEntry>;
  readonly #list: readonly ProjectFileEntry[];
  readonly #damaged = new Set<string>();

  constructor(entries: Map<string, ZipEntry>, limits: OpenLimits) {
    for (const [path, { size }] of entries) {
      if (/^(?:project|data\/[^/]+)$/.test(path)) checkDataFileSize(path, size);
      if (size > limits.maxFileSize) throw tooLargeFile(path, limits.maxFileSize);
    }
    this.#entries = new Map([...entries].sort(([a], [b]) => compareNames(a, b)));
    this.#list = [...this.#entries].map(([path, entry]) => ({ path, size: entry.size }));
  }

  list(): readonly ProjectFileEntry[] {
    return this.#list;
  }

  has(path: string): boolean {
    return this.#entries.has(path);
  }

  size(path: string): number | undefined {
    return this.#entries.get(path)?.size;
  }

  isDamaged(path: string): boolean {
    return this.#damaged.has(path);
  }

  bytes(path: string): Uint8Array {
    const entry = this.#entries.get(path);
    if (!entry) throw new SwbError("missing-file", `This project has no file called ${path}.`);
    const data = entry.read(path);
    if (crc32(data) !== entry.checksum) {
      // Much of the model can still be read after that, and a warning tells about the rest.
      if (!MODEL_FILES.has(path)) throw damagedFile(path);
      this.#damaged.add(path);
    }
    if (!ENCRYPTED.has(path) || isPlainText(data)) return data;
    const decrypted = decryptAesCbc(data, KEY, KEY);
    if (!decrypted) throw damagedFile(path);
    return decrypted;
  }

  text(path: string): string {
    return utf8.decode(this.bytes(path));
  }
}

/** Some tools leave out the encryption. The six files then start with a section or an object. */
function isPlainText(data: Uint8Array): boolean {
  if (data.length === 0) return true;
  try {
    // Encrypted data looks random, so somewhere in it there are bytes that are not text.
    return /^\s*(?:\{|@[\p{L}\p{N}_])/u.test(strictUtf8.decode(data));
  } catch {
    return false;
  }
}
