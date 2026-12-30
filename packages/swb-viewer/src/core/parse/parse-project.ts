import type { OpenedArchive } from "../archive/open-archive";
import { damagedFile, SwbError } from "../errors";
import type {
  ActivityLogic,
  Block,
  ComponentEntry,
  CustomBlock,
  EventEntry,
  LayoutFile,
  LibrarySettings,
  LocalLibrary,
  MoreBlockEntry,
  ProjectFiles,
  ProjectInfo,
  ProjectLibraries,
  ProjectResources,
  ResourceEntry,
  RootView,
  ScreenFile,
  SwbProject,
  VariableEntry,
  ViewImage,
  ViewLayout,
  ViewNode,
  ViewText,
} from "../types";
import { NO_COLOR } from "../color";
import { isContainerType, viewClassName, ViewType } from "../tables/view-types";
import {
  color,
  flag,
  integer,
  isObject,
  number,
  parseJson,
  text,
  textMap,
  textOrNull,
  type JsonObject,
} from "./json";

/**
 * Reads the model of a project. Damage that leaves something to show ends up in `warnings`, and
 * when there is nothing left to show, this throws a `SwbError`.
 */
export function parseProject(files: OpenedArchive): SwbProject {
  const details = readDataFile(files, "project");
  const screenList = readDataFile(files, "data/file");
  const views = readDataFile(files, "data/view");
  const blocks = readDataFile(files, "data/logic");
  const resources = readDataFile(files, "data/resource");
  const libraries = readDataFile(files, "data/library");
  const roots = readDataFile(files, "data/view_root");
  const customBlocks = readDataFile(files, "data/custom_blocks");
  const permissions = readDataFile(files, "data/permission");
  const localLibraries = readDataFile(files, "data/local_library");
  const settings = readDataFile(files, "data/project_config");
  const buildSettings = readDataFile(files, "data/build_config");
  const main = [screenList, views, blocks];
  const others = [resources, libraries, roots, customBlocks, permissions, localLibraries];

  const info = parseInfo(details, files);
  const { activities, customViews } = parseScreens(screenList);
  const layouts = parseLayouts(views, parseJsonFile(roots));
  const logic = parseLogic(blocks);
  if (main.every((file) => file.isMissing || file.error)) {
    const error = [...main, details].find((file) => file.error)?.error;
    if (error) throw nothingToShow(error);
  }

  for (const screen of activities) {
    layouts[screen.layoutName] ??= emptyLayout(screen.layoutName);
    if (screen.javaName) logic[screen.javaName] ??= emptyLogic(screen.javaName);
  }
  for (const screen of customViews) layouts[screen.layoutName] ??= emptyLayout(screen.layoutName);

  const project = {
    info,
    activities,
    customViews,
    layouts,
    logic,
    resources: parseResources(resources, files),
    libraries: parseLibraries(libraries),
    customBlocks: parseCustomBlocks(parseJsonFile(customBlocks)),
    permissions: parsePermissions(parseJsonFile(permissions)),
    localLibraries: parseLocalLibraries(parseJsonFile(localLibraries)),
    settings: textMap(parseJsonFile(settings)),
    buildSettings: textMap(parseJsonFile(buildSettings)),
    files,
  };
  // The project is new, or the export has lost them.
  const isEmpty = main.every((file) => file.isMissing);
  const warnings = (isEmpty ? [details] : [details, ...main, ...others, settings, buildSettings])
    .flatMap((file) => damageOf(file, files))
    .concat(isEmpty ? "There are no screens and no blocks in this file." : []);
  return { ...project, warnings };
}

// ---------------------------------------------------------------------------------------------
// The files of the model

/** The words for the warnings about a file of the model. */
interface DataFileWords {
  /** What the file has. */
  what: string;
  /** What is missing when some lines of it cannot be read. Only for files with sections. */
  inLines?: string;
  /** The warning when there is no such file. Only for files that every project has. */
  whenMissing?: string;
}

const DATA_FILES = {
  project: {
    what: "project details",
    whenMissing: "The project details are missing, so the name and the colors are not known.",
  },
  "data/file": {
    what: "list of screens",
    inLines: "screens",
    whenMissing: "The list of screens is missing, so only the main screen is listed.",
  },
  "data/view": {
    what: "screens",
    inLines: "views",
    whenMissing: "The file with the views is missing, so all screens are empty.",
  },
  "data/logic": {
    what: "blocks",
    inLines: "blocks, events or variables",
    whenMissing: "The file with the blocks is missing, so no screen has any.",
  },
  "data/resource": {
    what: "list of images, sounds and fonts",
    inLines: "images, sounds or fonts",
    whenMissing: "The list of images, sounds and fonts is missing.",
  },
  "data/library": {
    what: "library settings",
    inLines: "library settings",
    whenMissing: "The library settings are missing.",
  },
  "data/view_root": { what: "root layouts" },
  "data/custom_blocks": { what: "custom blocks" },
  "data/permission": { what: "permissions" },
  "data/local_library": { what: "local libraries" },
  "data/project_config": { what: "project settings" },
  "data/build_config": { what: "build settings" },
} satisfies Record<string, DataFileWords>;

interface DataFile {
  path: keyof typeof DATA_FILES;
  /** Empty when the file is missing or cannot be read. */
  content: string;
  isMissing: boolean;
  /** Why nothing in the file can be read. */
  error: SwbError | null;
  /** How many lines cannot be read, although the rest of the file can. */
  unreadableLines: number;
}

function readDataFile(files: OpenedArchive, path: DataFile["path"]): DataFile {
  const isMissing = !files.has(path);
  const file: DataFile = { path, content: "", isMissing, error: null, unreadableLines: 0 };
  if (isMissing) return file;
  try {
    file.content = files.text(path);
  } catch (error) {
    if (!(error instanceof SwbError)) throw error;
    file.error = error;
  }
  return file;
}

function nothingToShow(cause: SwbError): SwbError {
  return new SwbError(
    "damaged",
    `This project cannot be opened. ${cause.message} Make a new backup of the project.`,
    { cause },
  );
}

/** The warning about a file, if something is wrong with it. */
function damageOf(file: DataFile, files: OpenedArchive): string[] {
  const { path, isMissing, error, unreadableLines } = file;
  const { what, inLines, whenMissing }: DataFileWords = DATA_FILES[path];
  if (isMissing) return whenMissing ? [whenMissing] : [];
  if (error) return [`The ${what} could not be read. ${error.message}`];

  const isDamaged = files.isDamaged(path);
  if (unreadableLines > 0) {
    const lines = unreadableLines === 1 ? "1 line" : `${unreadableLines} lines`;
    const text = `${lines} of ${path} could not be read, so ${inLines} may be missing here.`;
    return [isDamaged ? `The file ${path} is damaged. ${text}` : text];
  }
  return isDamaged ? [`The file ${path} is damaged, so the ${what} may be wrong here.`] : [];
}

function parseJsonFile(file: DataFile): unknown {
  const value = parseJson(file.content);
  if (value === undefined && file.content.trim() !== "") file.error = damagedFile(file.path);
  return value;
}

// ---------------------------------------------------------------------------------------------
// Sections

/** The largest real projects have less than a fifth of this. */
const MAX_LINES = 100_000;

/** A part of a data file: a line with `@name`, then one entry on each line. */
interface Section {
  name: string;
  lines: string[];
}

/**
 * Splits a data file the way Sketchware does: lines in front of the first name belong to the first
 * section, and a section without lines does not replace an earlier one with the same name.
 */
function sectionsOf(file: DataFile): Section[] {
  const sections: Section[] = [];
  const filled = new Set<string>();
  let name = "";
  let lines: string[] = [];
  const finish = () => {
    const key = name.trim();
    if (key === "" || (lines.length === 0 && filled.has(key))) return;
    sections.push({ name, lines });
    if (lines.length > 0) filled.add(key);
  };

  let count = 0;
  for (const [line] of file.content.matchAll(/[^\r\n]+/g)) {
    if (++count > MAX_LINES) throw tooManyLines(file.path);
    if (!line.startsWith("@")) {
      lines.push(line);
      continue;
    }
    if (name !== "") {
      finish();
      lines = [];
    }
    name = line.slice(1);
  }
  finish();

  if (sections.length === 0 && file.content.trim() !== "") file.error = damagedFile(file.path);
  return sections;
}

function tooManyLines(path: string): SwbError {
  return new SwbError(
    "too-large",
    `This project cannot be opened, because ${path} is too large. ` +
      `The limit for this file is ${MAX_LINES.toLocaleString("en")} lines.`,
  );
}

/** Reads every line with `parse`, and counts the ones that it gives `null` for. */
function entriesOf<T>(file: DataFile, lines: string[], parse: (line: string) => T | null): T[] {
  const entries: T[] = [];
  for (const line of lines) {
    const entry = parse(line);
    if (entry !== null) entries.push(entry);
    else if (line.trim() !== "") file.unreadableLines++;
  }
  return entries;
}

function objectsOf(file: DataFile, lines: string[]): JsonObject[] {
  return entriesOf(file, lines, (line) => {
    const value = parseJson(line);
    return isObject(value) ? value : null;
  });
}

/** A record without the names that every object has, because the keys come from the project. */
function emptyRecord<T>(): Record<string, T> {
  return Object.create(null) as Record<string, T>;
}

// ---------------------------------------------------------------------------------------------
// Project details

const DEFAULT_COLORS = {
  accent: 0xff2196f3 | 0,
  primary: 0xff2196f3 | 0,
  primaryDark: 0xff1976d2 | 0,
  controlHighlight: 0x202196f3 | 0,
  controlNormal: 0xff2196f3 | 0,
};

function parseInfo(file: DataFile, files: ProjectFiles): ProjectInfo {
  const parsed = parseJson(file.content);
  const raw = isObject(parsed) ? parsed : {};
  if (raw !== parsed && !file.isMissing) file.error ??= damagedFile(file.path);
  const version = integer(raw.sketchware_ver, 0);
  return {
    id: text(raw.sc_id),
    appName: text(raw.my_app_name),
    projectName: text(raw.my_ws_name),
    packageName: text(raw.my_sc_pkg_name),
    versionName: text(raw.sc_ver_name),
    versionCode: text(raw.sc_ver_code),
    createdAt: parseDate(text(raw.my_sc_reg_dt)),
    sketchwareVersion: version > 0 ? version : null,
    iconPath: flag(raw.custom_icon, false) ? findIcon(files) : null,
    isIconAdaptive: flag(raw.isIconAdaptive, false),
    colors: {
      accent: color(raw.color_accent, DEFAULT_COLORS.accent),
      primary: color(raw.color_primary, DEFAULT_COLORS.primary),
      primaryDark: color(raw.color_primary_dark, DEFAULT_COLORS.primaryDark),
      controlHighlight: color(raw.color_control_highlight, DEFAULT_COLORS.controlHighlight),
      controlNormal: color(raw.color_control_normal, DEFAULT_COLORS.controlNormal),
    },
  };
}

/** The date is saved as `yyyyMMddHHmmss`. */
function parseDate(value: string): string | null {
  const match = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/.exec(value);
  if (!match) return null;
  const [, year, month, day, hour, minute, second] = match;
  const iso = `${year}-${month}-${day}T${hour}:${minute}:${second}`;
  // A day that does not exist, such as 31 February, is either refused or moved to another day.
  const date = new Date(`${iso}Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso) ? iso : null;
}

function findIcon(files: ProjectFiles): string | null {
  const known = ["resources/icons/icon.png", "resources/icons/ic_launcher.png"];
  const found = known.find((path) => files.has(path));
  if (found) return found;
  const isPicture = /^resources\/icons\/.*\.(?:png|webp|jpe?g)$/i;
  return files.list().find((file) => isPicture.test(file.path))?.path ?? null;
}

// ---------------------------------------------------------------------------------------------
// Screens

const OPTION_TOOLBAR = 1;
const OPTION_FULLSCREEN = 2;
const OPTION_DRAWER = 4;
const OPTION_FAB = 8;

function parseScreens(file: DataFile): { activities: ScreenFile[]; customViews: ScreenFile[] } {
  // Two entries with the same name are one screen. The last one counts, as in Sketchware.
  const activities = new Map<string, ScreenFile>();
  const customViews = new Map<string, ScreenFile>();
  for (const { name, lines } of sectionsOf(file)) {
    const target = name === "activity" ? activities : name === "customview" ? customViews : null;
    if (!target) continue;
    for (const raw of objectsOf(file, lines)) {
      const screen = parseScreen(raw);
      if (screen) target.set(screen.name, screen);
    }
  }

  // Sketchware Pro starts every project with this screen, also when the list is missing.
  const main =
    activities.get("main") ?? parseScreen({ fileName: "main", options: OPTION_TOOLBAR })!;
  activities.delete("main");
  return { activities: [main, ...activities.values()], customViews: [...customViews.values()] };
}

function parseScreen(raw: JsonObject): ScreenFile | null {
  const name = text(raw.fileName);
  if (name === "") return null;
  const type = integer(raw.fileType, 0);
  const kind = type === 0 ? "activity" : type === 2 ? "drawer" : "customView";
  const options = optionsOf(raw);
  const className = kind === "activity" ? activityClassName(name) : null;
  return {
    name,
    kind,
    layoutName: `${name}.xml`,
    javaName: className && `${className}.java`,
    className,
    hasToolbar: kind === "activity" && (options & OPTION_TOOLBAR) !== 0,
    isFullscreen: kind === "activity" && (options & OPTION_FULLSCREEN) !== 0,
    hasDrawer: kind === "activity" && (options & OPTION_DRAWER) !== 0,
    hasFab: kind === "activity" && (options & OPTION_FAB) !== 0,
    orientation:
      (["portrait", "landscape", "both"] as const)[integer(raw.orientation, 0)] ?? "both",
    keyboard:
      (["unspecified", "visible", "hidden"] as const)[integer(raw.keyboardSetting, 0)] ??
      "unspecified",
  };
}

/** Old projects have a theme number instead of the options. */
function optionsOf(raw: JsonObject): number {
  const theme = integer(raw.theme, -1);
  if (theme === -1) return integer(raw.options, 0);
  if (theme === 0) return OPTION_TOOLBAR;
  return theme === 1 ? 0 : OPTION_FULLSCREEN;
}

/** `profile_edit` becomes `ProfileEditActivity`. */
export function activityClassName(name: string): string {
  let end = name.length;
  while (name[end - 1] === "_") end--;
  const joined = name
    .slice(0, end)
    .toLowerCase()
    .replace(/_+(.)/g, (_, letter: string) => letter.toUpperCase());
  return `${joined.charAt(0).toUpperCase()}${joined.slice(1)}Activity`;
}

// ---------------------------------------------------------------------------------------------
// Layouts

/** Every layout gets an object of its own, because a program that uses the model may change it. */
function defaultRoot(): RootView {
  return {
    className: "LinearLayout",
    attributes: {
      "android:layout_width": "match_parent",
      "android:layout_height": "match_parent",
      "android:orientation": "vertical",
    },
  };
}

function emptyLayout(name: string, root: RootView = defaultRoot()): LayoutFile {
  return { name, root, views: [], all: [], fab: null };
}

function parseLayouts(file: DataFile, roots: unknown): Record<string, LayoutFile> {
  const layouts = emptyRecord<LayoutFile>();
  for (const { name: section, lines } of sectionsOf(file)) {
    const [name, part] = splitAfter(section, ".xml");
    if (part !== "" && part !== "_fab") continue;
    const layout = (layouts[name] ??= emptyLayout(name, rootOf(roots, name)));
    if (part === "_fab") {
      const raw = objectsOf(file, lines)[0];
      layout.fab = raw ? parseView(raw) : null;
    } else {
      layout.all = objectsOf(file, lines).map(parseView);
      layout.views = buildTree(layout.all);
    }
  }
  return layouts;
}

/** Splits `main.xml_fab` behind the ending of the file. The second part is `null` without one. */
function splitAfter(section: string, ending: string): [name: string, part: string | null] {
  const at = section.indexOf(ending);
  if (at < 0) return [section, null];
  return [section.slice(0, at + ending.length), section.slice(at + ending.length)];
}

function rootOf(roots: unknown, name: string): RootView {
  const raw = isObject(roots) && Object.hasOwn(roots, name) ? roots[name] : undefined;
  if (!isObject(raw)) return defaultRoot();
  return {
    className: text(raw.class_name) || defaultRoot().className,
    attributes: textMap(raw.attributes),
  };
}

/**
 * Puts the views inside each other. Like Sketchware, this leaves out a view whose parent does not
 * exist or cannot hold other views.
 */
function buildTree(all: ViewNode[]): ViewNode[] {
  const byParent = new Map<string, ViewNode[]>();
  for (const view of all) {
    const siblings = byParent.get(view.parent);
    if (siblings) siblings.push(view);
    else byParent.set(view.parent, [view]);
  }

  // Taking the children out of the map makes sure that no view shows up twice, not even when two
  // views have the same id or a view is its own parent.
  const take = (parent: string): ViewNode[] => {
    const children = byParent.get(parent);
    if (!children) return [];
    byParent.delete(parent);
    return children.sort((a, b) => a.index - b.index);
  };

  const top = take("root");
  const placed = [...top];
  // The list grows while the loop goes through it.
  for (const view of placed) {
    if (!isContainerType(view.type)) continue;
    view.children = take(view.id);
    for (const child of view.children) placed.push(child);
  }
  return top;
}

function parseView(raw: JsonObject): ViewNode {
  const type = integer(raw.type, 0);
  return {
    id: text(raw.id),
    type,
    className: viewClassName(type) || viewClassName(ViewType.LinearLayout),
    convert: text(raw.convert),
    parent: text(raw.parent, "root"),
    parentType: integer(raw.parentType, -1),
    index: integer(raw.index, 0),
    layout: parseViewLayout(isObject(raw.layout) ? raw.layout : {}),
    text: parseViewText(isObject(raw.text) ? raw.text : {}),
    image: parseViewImage(isObject(raw.image) ? raw.image : {}),
    alpha: number(raw.alpha, 1),
    translationX: number(raw.translationX, 0),
    translationY: number(raw.translationY, 0),
    scaleX: number(raw.scaleX, 1),
    scaleY: number(raw.scaleY, 1),
    enabled: flag(raw.enabled, true),
    clickable: flag(raw.clickable, true),
    checked: flag(raw.checked, false),
    spinnerMode: integer(raw.spinnerMode, 1),
    dividerHeight: integer(raw.dividerHeight, 1),
    choiceMode: integer(raw.choiceMode, 0),
    progress: integer(raw.progress, 0),
    max: integer(raw.max, 100),
    progressStyle: text(raw.progressStyle, "?android:progressBarStyle"),
    indeterminate: text(raw.indeterminate, "false"),
    firstDayOfWeek: integer(raw.firstDayOfWeek, 1),
    adSize: text(raw.adSize),
    adUnitId: text(raw.adUnitId),
    customView: text(raw.customView),
    inject: text(raw.inject),
    parentAttributes: textMap(raw.parentAttributes),
    children: [],
  };
}

function parseViewLayout(raw: JsonObject): ViewLayout {
  return {
    width: integer(raw.width, -2),
    height: integer(raw.height, -2),
    orientation: integer(raw.orientation, -1),
    gravity: integer(raw.gravity, 0),
    layoutGravity: integer(raw.layoutGravity, 0),
    marginLeft: integer(raw.marginLeft, 0),
    marginTop: integer(raw.marginTop, 0),
    marginRight: integer(raw.marginRight, 0),
    marginBottom: integer(raw.marginBottom, 0),
    paddingLeft: integer(raw.paddingLeft, 0),
    paddingTop: integer(raw.paddingTop, 0),
    paddingRight: integer(raw.paddingRight, 0),
    paddingBottom: integer(raw.paddingBottom, 0),
    weight: integer(raw.weight, 0),
    weightSum: integer(raw.weightSum, 0),
    backgroundColor: color(raw.backgroundColor, NO_COLOR),
    borderColor: color(raw.borderColor, 0xff008dcd | 0),
    backgroundResource: textOrNull(raw.backgroundResource),
    backgroundResColor: textOrNull(raw.backgroundResColor),
  };
}

function parseViewText(raw: JsonObject): ViewText {
  return {
    text: text(raw.text),
    textSize: integer(raw.textSize, 12),
    textColor: color(raw.textColor, NO_COLOR),
    resTextColor: textOrNull(raw.resTextColor),
    textType: integer(raw.textType, 0),
    textFont: text(raw.textFont, "default_font"),
    hint: text(raw.hint),
    hintColor: color(raw.hintColor, NO_COLOR),
    resHintColor: textOrNull(raw.resHintColor),
    singleLine: flag(raw.singleLine, false),
    line: integer(raw.line, 0),
    inputType: integer(raw.inputType, 1),
    imeOption: integer(raw.imeOption, 0),
  };
}

function parseViewImage(raw: JsonObject): ViewImage {
  return {
    resName: text(raw.resName),
    scaleType: text(raw.scaleType, "CENTER"),
    rotate: integer(raw.rotate, 0),
  };
}

// ---------------------------------------------------------------------------------------------
// Logic

function emptyLogic(javaName: string): ActivityLogic {
  return {
    javaName,
    variables: [],
    lists: [],
    components: [],
    events: [],
    moreBlocks: [],
    scripts: emptyRecord(),
  };
}

function parseLogic(file: DataFile): Record<string, ActivityLogic> {
  const logic = emptyRecord<ActivityLogic>();
  for (const { name: section, lines } of sectionsOf(file)) {
    const [javaName, part] = splitAfter(section.trim(), ".java");
    if (!part?.startsWith("_") || part === "_") continue;
    const activity = (logic[javaName] ??= emptyLogic(javaName));
    const key = part.slice(1);
    switch (key) {
      case "var":
        activity.variables = entriesOf(file, lines, parseVariable);
        break;
      case "list":
        activity.lists = entriesOf(file, lines, parseVariable);
        break;
      case "components":
        activity.components = objectsOf(file, lines).map(parseComponent);
        break;
      case "events":
        activity.events = objectsOf(file, lines).map(parseEvent);
        break;
      case "func":
        activity.moreBlocks = entriesOf(file, lines, parseMoreBlock);
        break;
      default:
        activity.scripts[key] = objectsOf(file, lines).map(parseBlock);
    }
  }
  return logic;
}

/** Splits `2:name` at the first colon. */
function splitEntry(line: string): [string, string] | null {
  const colon = line.indexOf(":");
  return colon < 0 ? null : [line.slice(0, colon), line.slice(colon + 1)];
}

function parseVariable(line: string): VariableEntry | null {
  const entry = splitEntry(line);
  if (!entry || !/^\s*\d+\s*$/.test(entry[0])) return null;
  return { type: Number(entry[0]), name: entry[1] };
}

function parseMoreBlock(line: string): MoreBlockEntry | null {
  const entry = splitEntry(line);
  if (!entry) return null;
  return { key: `${entry[0]}_moreBlock`, name: entry[0], spec: entry[1] };
}

function parseComponent(raw: JsonObject): ComponentEntry {
  return {
    type: integer(raw.type, 0),
    id: text(raw.componentId),
    param1: text(raw.param1),
    param2: text(raw.param2),
    param3: text(raw.param3),
  };
}

function parseEvent(raw: JsonObject): EventEntry {
  const targetId = text(raw.targetId);
  const eventName = text(raw.eventName);
  return {
    key: `${targetId}_${eventName}`,
    eventType: integer(raw.eventType, 0),
    targetId,
    targetType: integer(raw.targetType, 0),
    eventName,
  };
}

function parseBlock(raw: JsonObject): Block {
  return {
    id: text(raw.id),
    opCode: text(raw.opCode),
    spec: text(raw.spec),
    type: text(raw.type, " "),
    typeName: text(raw.typeName),
    color: color(raw.color, 0),
    parameters: Array.isArray(raw.parameters) ? raw.parameters.map((value) => text(value)) : [],
    subStack1: integer(raw.subStack1, -1),
    subStack2: integer(raw.subStack2, -1),
    nextBlock: integer(raw.nextBlock, -1),
  };
}

// ---------------------------------------------------------------------------------------------
// Everything else

function parseResources(file: DataFile, files: ProjectFiles): ProjectResources {
  const resources: ProjectResources = { images: [], sounds: [], fonts: [] };
  for (const { name: section, lines } of sectionsOf(file)) {
    if (section !== "images" && section !== "sounds" && section !== "fonts") continue;
    resources[section] = objectsOf(file, lines).map((raw): ResourceEntry => {
      const fileName = text(raw.resFullName);
      const path = `resources/${section}/${fileName}`;
      return {
        name: text(raw.resName),
        fileName,
        path: files.has(path) ? path : null,
        isBuiltIn: integer(raw.resType, 1) === 0,
      };
    });
  }
  return resources;
}

function parseLibraries(file: DataFile): ProjectLibraries {
  const byName = new Map<string, JsonObject>();
  for (const { name, lines } of sectionsOf(file)) {
    byName.set(name, objectsOf(file, lines)[0] ?? {});
  }
  return {
    firebase: parseLibrary(byName.get("firebaseDB")),
    compat: parseLibrary(byName.get("compat")),
    admob: parseLibrary(byName.get("admob")),
    googleMap: parseLibrary(byName.get("googleMap")),
  };
}

function parseLibrary(raw: JsonObject = {}): LibrarySettings {
  const list = (value: unknown) => (Array.isArray(value) ? value.filter(isObject) : []);
  return {
    enabled: text(raw.useYn) === "Y",
    data: text(raw.data),
    appId: text(raw.appId),
    reserved1: text(raw.reserved1),
    reserved2: text(raw.reserved2),
    reserved3: text(raw.reserved3),
    adUnits: list(raw.adUnits).map((unit) => ({ id: text(unit.id), name: text(unit.name) })),
    testDevices: list(raw.testDevices).map((device) => text(device.deviceId)),
    configurations: isObject(raw.configurations) ? raw.configurations : {},
  };
}

function parseCustomBlocks(value: unknown): CustomBlock[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isObject).map((raw) => ({
    name: text(raw.name),
    spec: text(raw.spec),
    spec2: text(raw.spec2),
    code: text(raw.code),
    color: color(raw.color, 0),
    paletteColor: color(raw.paletteColor, 0),
  }));
}

function parsePermissions(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];
}

function parseLocalLibraries(value: unknown): LocalLibrary[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isObject)
    .map((raw) => ({ name: text(raw.name), packageName: text(raw.packageName) }))
    .filter((library) => library.name !== "");
}
