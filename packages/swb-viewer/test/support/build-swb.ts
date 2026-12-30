/**
 * Builds the bytes of a `.swb` from a readable description. The tests use it for small projects,
 * and the website for its sample projects:
 *
 *     const bytes = buildSwb({
 *       screens: [{ name: "main", toolbar: true }],
 *       layouts: { "main.xml": [view("TextView", "title", { text: "Hello" })] },
 *       logic: {
 *         "MainActivity.java": {
 *           variables: { name: "text" },
 *           scripts: [onCreate([block("setText", "title", variable("name", "text"))])],
 *         },
 *       },
 *     });
 *
 * Node.js also runs this file as it is, without a build step. That is why it takes only types from
 * the rest of the repository.
 */
import { createCipheriv } from "node:crypto";
import { zipSync } from "fflate";
import type {
  Block,
  CustomBlock,
  LibrarySettings,
  LocalLibrary,
  ProjectColors,
  ProjectInfo,
  ProjectLibraries,
  RootView,
  ScreenFile,
  ViewImage,
  ViewLayout,
  ViewNode,
  ViewText,
} from "../../src/core/types";

export interface SwbDescription {
  info?: Partial<Omit<ProjectInfo, "iconPath" | "colors">> & { colors?: Partial<ProjectColors> };
  /** The activities. A project has at least `main`. */
  screens?: ScreenDescription[];
  /** The names of the custom views, such as `row`. */
  customViews?: string[];
  /** By file name: `main.xml`, `_drawer_main.xml`, `row.xml`. */
  layouts?: Record<string, ViewDescription[]>;
  /** The outermost view of a layout, for authors who changed it. By file name. */
  rootLayouts?: Record<string, RootView>;
  /** By file name: `MainActivity.java`. */
  logic?: Record<string, LogicDescription>;
  resources?: ResourcesDescription;
  libraries?: { [Name in keyof ProjectLibraries]?: Partial<LibrarySettings> };
  customBlocks?: CustomBlockDescription[];
  permissions?: string[];
  localLibraries?: LocalLibrary[];
  settings?: Record<string, string>;
  buildSettings?: Record<string, string>;
  /** Any other file by path, for example `data/files/java/Dates.java`. Wins over the ones above. */
  files?: Record<string, Uint8Array | string>;
}

export interface ScreenDescription {
  name: string;
  toolbar?: boolean;
  fullscreen?: boolean;
  /** The views of the drawer are in the layout `_drawer_<name>.xml`. */
  drawer?: boolean;
  fab?: boolean | ViewProperties;
  orientation?: ScreenFile["orientation"];
  keyboard?: ScreenFile["keyboard"];
}

export interface LogicDescription {
  /** The types by name. `own` has a Java declaration instead of a name: `private File picture`. */
  variables?: Record<string, "boolean" | "number" | "text" | "map" | "own">;
  lists?: Record<string, "number" | "text" | "map">;
  components?: ComponentDescription[];
  moreBlocks?: MoreBlockDescription[];
  scripts?: ScriptDescription[];
}

export interface ResourcesDescription {
  /** The files by name, for example `fern.png`. */
  images?: Record<string, Uint8Array>;
  sounds?: Record<string, Uint8Array>;
  fonts?: Record<string, Uint8Array>;
  /** The app icon, a PNG file. */
  icon?: Uint8Array;
}

/** Files by their path in the project, before they are encrypted. */
export type SwbFiles = Record<string, Uint8Array>;

export function buildSwb(description: SwbDescription): Uint8Array {
  return packSwb(swbFiles(description));
}

// ---------------------------------------------------------------------------------------------
// Views

export const MATCH_PARENT = -1;
export const WRAP_CONTENT = -2;

export const HORIZONTAL = 0;
export const VERTICAL = 1;

/** Combine them with `|`, for example `Gravity.right | Gravity.bottom`. */
export const Gravity = {
  left: 3,
  right: 5,
  top: 48,
  bottom: 80,
  centerHorizontal: 1,
  centerVertical: 16,
  center: 17,
} as const;

const VIEW_TYPES = {
  LinearLayout: 0,
  RelativeLayout: 1,
  HorizontalScrollView: 2,
  Button: 3,
  TextView: 4,
  EditText: 5,
  ImageView: 6,
  WebView: 7,
  ProgressBar: 8,
  ListView: 9,
  Spinner: 10,
  CheckBox: 11,
  ScrollView: 12,
  Switch: 13,
  SeekBar: 14,
  CalendarView: 15,
  FloatingActionButton: 16,
  RadioButton: 19,
  RatingBar: 20,
  GridView: 25,
  CardView: 36,
  TextInputLayout: 38,
  RadioGroup: 40,
  MaterialButton: 41,
  CircleImageView: 43,
  RecyclerView: 48,
} as const;

export type ViewClass = keyof typeof VIEW_TYPES;

type PlainViewProperties = Pick<
  ViewNode,
  | "convert"
  | "alpha"
  | "translationX"
  | "translationY"
  | "scaleX"
  | "scaleY"
  | "enabled"
  | "clickable"
  | "checked"
  | "spinnerMode"
  | "dividerHeight"
  | "choiceMode"
  | "progress"
  | "max"
  | "progressStyle"
  | "indeterminate"
  | "firstDayOfWeek"
  | "adSize"
  | "adUnitId"
  | "customView"
  | "inject"
  | "parentAttributes"
>;

/** The names are the ones of `ViewNode`, without the groups `layout`, `text` and `image`. */
export interface ViewProperties
  extends Partial<PlainViewProperties>, Partial<ViewLayout>, Partial<ViewText>, Partial<ViewImage> {
  /** The margin on all sides that have no own value. */
  margin?: number;
  /** The padding on all sides that have no own value. */
  padding?: number;
}

export interface ViewDescription {
  className: ViewClass;
  id: string;
  properties: ViewProperties;
  children: ViewDescription[];
}

/** A view that is as large as its content, with black text of 12 sp, unless `properties` differ. */
export function view(
  className: ViewClass,
  id: string,
  properties: ViewProperties = {},
  children: ViewDescription[] = [],
): ViewDescription {
  return { className, id, properties, children };
}

// ---------------------------------------------------------------------------------------------
// Blocks

type BlockTable = Record<string, readonly [type: string, spec: string]>;

/** The color that Sketchware saves with each group of blocks, and the type and text of the blocks. */
const BLOCK_GROUPS: readonly { color: number; blocks: BlockTable }[] = [
  {
    color: 0xff4a6cd4 | 0,
    blocks: {
      setText: [" ", "%m.textview setText %s"],
      getText: ["s", "%m.textview getText"],
      setTypeface: [" ", "%m.textview setTypeface %m.font with style %m.typeface"],
      setTextColor: [" ", "%m.textview setTextColor %m.color"],
      setTextSize: [" ", "%m.textview setTextSize %d"],
      setHint: [" ", "%m.edittext set hint text to %s"],
      EditTextShowError: [" ", "%m.edittext show error %s"],
      setImage: [" ", "%m.imageview setImage %m.resource"],
      setColorFilter: [" ", "%m.imageview setColorFilter %m.color"],
      setEnable: [" ", "%m.view setEnable %b"],
      getEnable: ["b", "%m.view getEnable"],
      setVisible: [" ", "%m.view setVisible %m.visible"],
      setClickable: [" ", "%m.view setClickable %b"],
      setBgColor: [" ", "%m.view setBackgroundColor %m.color"],
      setBgResource: [" ", "%m.view setBackgroundResource %m.resource_bg"],
      setCornerRadiusView: [" ", "%m.view setCornerRadius %d color %m.color"],
      setElevation: [" ", "%m.view setElevation %d"],
      setAlpha: [" ", "%m.view setAlpha %d"],
      setRotate: [" ", "%m.view setRotation %d"],
      requestFocus: [" ", "%m.view request focus"],
      viewOnClick: ["c", "When %m.view clicked"],
      setChecked: [" ", "%m.checkbox setChecked %b"],
      getChecked: ["b", "%m.checkbox getChecked"],
      seekBarSetProgress: [" ", "%m.seekbar setProgress %d"],
      seekBarGetProgress: ["d", "%m.seekbar getProgress"],
      seekBarSetMax: [" ", "%m.seekbar setMax %d"],
      listSetData: [" ", "%m.listview setListViewData %m.listStr"],
      listSetCustomViewData: [" ", "%m.listview setListCustomViewData %m.listMap"],
      listRefresh: [" ", "%m.listview refreshData"],
      listSmoothScrollTo: [" ", "%m.listview smoothScrollToPosition %d"],
      spnSetData: [" ", "%m.spinner setSpinnerData %m.listStr"],
      spnGetSelection: ["d", "%m.spinner getSelection"],
      spnSetSelection: [" ", "%m.spinner setSelection %d"],
      gridSetNumColumns: [" ", "%m.gridview setNumColumns %d"],
      gridSetCustomViewData: [" ", "%m.gridview setGridCustomViewData %m.listMap"],
      recyclerSetLayoutManager: [" ", "%m.recyclerview setLayoutManager"],
      recyclerSetCustomViewData: [" ", "%m.recyclerview setRecyclerCustomViewData %m.listMap"],
      getRating: ["d", "%m.ratingbar getRating"],
      setRating: [" ", "%m.ratingbar setRating%d"],
      showSnackbar: ["c", "%m.view showSnackbar text %s actionText %s onClick"],
      openDrawer: [" ", "openDrawer"],
      closeDrawer: [" ", "closeDrawer"],
      isDrawerOpen: ["b", "isDrawerOpen"],
    },
  },
  {
    color: 0xffee7d16 | 0,
    blocks: {
      setVarBoolean: [" ", "set %m.varBool to %b"],
      setVarInt: [" ", "set %m.varInt to %d"],
      increaseInt: [" ", "%m.varInt increase 1"],
      decreaseInt: [" ", "%m.varInt decrease 1"],
      setVarString: [" ", "set %m.varStr to %s"],
      mapCreateNew: [" ", "%m.varMap create new map"],
      mapPut: [" ", "%m.varMap put key %s value %s"],
      mapGet: ["s", "%m.varMap get key %s"],
      mapContainKey: ["b", "%m.varMap contain key %s"],
      mapRemoveKey: [" ", "%m.varMap remove key %s"],
      mapSize: ["d", "%m.varMap size"],
      mapClear: [" ", "%m.varMap clear"],
      mapIsEmpty: ["b", "%m.varMap is empty"],
      mapGetAllKeys: [" ", "%m.varMap get all keys to %m.listStr"],
    },
  },
  {
    color: 0xffcc5b22 | 0,
    blocks: {
      addListInt: [" ", "add %d to %m.listInt"],
      getAtListInt: ["d", "get at %d of %m.listInt"],
      addListStr: [" ", "add %s to %m.listStr"],
      insertListStr: [" ", "insert %s at %d to %m.listStr"],
      getAtListStr: ["s", "get at %d of %m.listStr"],
      indexListStr: ["d", "index %s in %m.listStr"],
      containListStr: ["b", "%m.listStr contains %s"],
      addListMap: [" ", "add key %s value %s to %m.listMap"],
      setListMap: [" ", "set key %s value %s at %d to %m.listMap"],
      getAtListMap: ["s", "get value at %d key %s of %m.listMap"],
      containListMap: ["b", "%m.listMap contains at %d key %s"],
      addMapToList: [" ", "add %m.varMap to %m.listMap"],
      insertMapToList: [" ", "insert %m.varMap at %d to %m.listMap"],
      getMapInList: [" ", "get at %d of %m.listMap to %m.varMap"],
      deleteList: [" ", "delete at %d of %m.list"],
      lengthList: ["d", "length of %m.list"],
      clearList: [" ", "clear %m.list"],
    },
  },
  {
    color: 0xffe1a92a | 0,
    blocks: {
      repeat: ["c", "repeat %d"],
      forever: ["c", "forever"],
      break: ["f", "stop"],
      if: ["c", "if %b then"],
      ifElse: ["e", "if %b then"],
      tryCatch: ["e", "try"],
      returnString: ["f", "return %s"],
      returnNumber: ["f", "return %d"],
      returnBoolean: ["f", "return %b"],
    },
  },
  {
    color: 0xff5cb722 | 0,
    blocks: {
      true: ["b", "true"],
      false: ["b", "false"],
      "<": ["b", "%d < %d"],
      "=": ["b", "%d = %d"],
      ">": ["b", "%d > %d"],
      "&&": ["b", "%b and %b"],
      "||": ["b", "%b or %b"],
      not: ["b", "not %b"],
      "+": ["d", "%d + %d"],
      "-": ["d", "%d - %d"],
      "*": ["d", "%d * %d"],
      "/": ["d", "%d / %d"],
      "%": ["d", "%d % %d"],
      random: ["d", "pick random %d to %d"],
      stringLength: ["d", "length of %s"],
      stringJoin: ["s", "join %s and %s"],
      stringIndex: ["d", "index %s of %s"],
      stringSub: ["s", "%s substring %d to %d"],
      stringEquals: ["b", "%s equals %s"],
      stringContains: ["b", "%s contains %s"],
      stringReplace: ["s", "%s replace all %s with %s"],
      trim: ["s", "trim %s"],
      toUpperCase: ["s", "toUpperCase %s"],
      toLowerCase: ["s", "toLowerCase %s"],
      toNumber: ["d", "toNumber %s"],
      // Every object has a `toString`, which is why TypeScript needs help with the type of this one.
      toString: ["s", "toString %d without decimal"] as const,
      toStringWithDecimal: ["s", "toString %d with decimal"],
      toStringFormat: ["s", "%d toDecimalFormat %s"],
      strToMap: [" ", "JSON %s to %m.varMap"],
      mapToStr: ["s", "%m.varMap to Json String"],
      strToListMap: [" ", "JSON %s to %m.listMap"],
      listMapToStr: ["s", "%m.listMap to Json String"],
      addSourceDirectly: [" ", "add source directly %s.inputOnly"],
      asdBoolean: ["b", "boolean %s.inputOnly"],
      asdNumber: ["d", "number %s.inputOnly"],
      asdString: ["s", "string %s.inputOnly"],
    },
  },
  {
    color: 0xff23b9a9 | 0,
    blocks: {
      mathGetDip: ["d", "getDip %d"],
      mathMin: ["d", "minimum of %d and %d"],
      mathMax: ["d", "maximum of %d and %d"],
      mathRound: ["d", "round %d"],
      mathCeil: ["d", "ceil %d"],
      mathFloor: ["d", "floor %d"],
    },
  },
  {
    color: 0xff2ca5e2 | 0,
    blocks: {
      doToast: [" ", "Toast %s"],
      copyToClipboard: [" ", "copyToClipboard %s"],
      setTitle: [" ", "Activity set title %s"],
      finishActivity: ["f", "Finish Activity"],
      intentSetAction: [" ", "%m.intent setAction %m.intentAction"],
      intentSetData: [" ", "%m.intent setData %s.intentData"],
      intentSetScreen: [" ", "%m.intent setScreen %m.activity"],
      intentPutExtra: [" ", "%m.intent putExtra key %s value %s"],
      intentSetFlags: [" ", "%m.intent setFlags %m.intentFlags"],
      intentGetString: ["s", "Activity getExtra key %s"],
      startActivity: [" ", "StartActivity %m.intent"],
      fileGetData: ["s", "%m.file getData key %s"],
      fileSetData: [" ", "%m.file setData key %s value %s"],
      fileRemoveData: [" ", "%m.file removeData key %s"],
      calendarGetNow: [" ", "%m.calendar getNow"],
      calendarAdd: [" ", "%m.calendar add %m.calendarField value %d"],
      calendarSet: [" ", "%m.calendar set %m.calendarField value %d"],
      calendarFormat: ["s", "%m.calendar Format %s"],
      calendarDiff: ["d", "Difference %m.calendar - %m.calendar"],
      calendarGetTime: ["d", "%m.calendar getTime(ms)"],
      calendarSetTime: [" ", "%m.calendar setTime %d ms"],
      timerAfter: ["c", "%m.timer after %d ms"],
      timerEvery: ["c", "%m.timer after %d ms for every %d ms"],
      timerCancel: [" ", "%m.timer cancel"],
      vibratorAction: [" ", "%m.vibrator vibrate for %d ms"],
      mediaplayerCreate: [" ", "%m.mediaplayer create %m.sound"],
      mediaplayerStart: [" ", "%m.mediaplayer start"],
      mediaplayerRelease: [" ", "%m.mediaplayer release"],
      objectanimatorSetTarget: [" ", "%m.objectanimator set target %m.view"],
      objectanimatorSetProperty: [" ", "%m.objectanimator set property %m.animatorproperty"],
      objectanimatorSetFromTo: [" ", "%m.objectanimator set values from %d to %d"],
      objectanimatorSetDuration: [" ", "%m.objectanimator set duration %d"],
      objectanimatorStart: [" ", "%m.objectanimator start"],
      dialogSetTitle: [" ", "%m.dialog set title %s"],
      dialogSetMessage: [" ", "%m.dialog set message %s"],
      dialogOkButton: ["c", "%m.dialog OK Button %s Clicked"],
      dialogCancelButton: ["c", "%m.dialog Cancel Button %s Clicked"],
      dialogNeutralButton: ["c", "%m.dialog Neutral Button %s Clicked"],
      dialogShow: [" ", "%m.dialog show"],
      requestnetworkSetParams: [
        " ",
        "%m.requestnetwork set params %m.varMap to request type %m.requestType",
      ],
      requestnetworkSetHeaders: [" ", "%m.requestnetwork set headers %m.varMap"],
      requestnetworkStartRequestNetwork: [
        " ",
        "%m.requestnetwork start network request to method %m.method to url %s with tag %s",
      ],
    },
  },
];

const VARIABLE_COLOR = 0xffee7d16 | 0;
const LIST_COLOR = 0xffcc5b22 | 0;
const OTHER_COLOR = 0xff8a55d7 | 0;

/** A text, a number, or a value block. */
export type BlockValue = string | number | BlockDescription;

export interface BlockDescription {
  opCode: string;
  type: string;
  typeName: string;
  spec: string;
  color: number;
  values: BlockValue[];
  /** The blocks inside a loop or an `if`. */
  inside: BlockDescription[];
  /** The blocks in the second part of an `if … else`. */
  otherwise: BlockDescription[];
}

/** One of the blocks in the table above: `block("setText", "title", "Hello")`. */
export function block(opCode: string, ...values: BlockValue[]): BlockDescription {
  for (const { color, blocks } of BLOCK_GROUPS) {
    const known = Object.hasOwn(blocks, opCode) ? blocks[opCode] : undefined;
    if (known) return describeBlock({ opCode, type: known[0], spec: known[1], color }, values);
  }
  throw new Error(`The text of the block "${opCode}" is not known. Describe it with otherBlock().`);
}

/** A block that the table does not have. */
export function otherBlock(
  kind: Pick<BlockDescription, "opCode" | "type" | "spec"> & { color?: number; typeName?: string },
  ...values: BlockValue[]
): BlockDescription {
  return describeBlock(kind, values);
}

function describeBlock(
  kind: Pick<BlockDescription, "opCode" | "type" | "spec"> & { color?: number; typeName?: string },
  values: BlockValue[],
): BlockDescription {
  const places = kind.spec.match(/%[a-z]/g)?.length ?? 0;
  if (places !== values.length) {
    throw new Error(`"${kind.spec}" takes ${places} values, not ${values.length}.`);
  }
  return { color: OTHER_COLOR, typeName: "", ...kind, values, inside: [], otherwise: [] };
}

/** Puts blocks into a loop or an `if`, and into the second part of an `if … else`. */
export function within(
  head: BlockDescription,
  inside: BlockDescription[],
  otherwise: BlockDescription[] = [],
): BlockDescription {
  return { ...head, inside, otherwise };
}

type ValueKind = "boolean" | "number" | "text" | "map";

const VALUE_TYPES: Record<ValueKind, { type: string; typeName: string }> = {
  boolean: { type: "b", typeName: "" },
  number: { type: "d", typeName: "" },
  text: { type: "s", typeName: "" },
  map: { type: "a", typeName: "Map" },
};

/** The value of a variable. */
export function variable(name: string, kind: ValueKind): BlockDescription {
  const type = VALUE_TYPES[kind];
  return describeBlock({ opCode: "getVar", spec: name, color: VARIABLE_COLOR, ...type }, []);
}

/** A list as a value, for example for a more block. */
export function list(name: string, kind: "number" | "text" | "map"): BlockDescription {
  const typeName = { number: "List Number", text: "List String", map: "List Map" }[kind];
  return describeBlock(
    { opCode: "getVar", spec: name, type: "l", typeName, color: LIST_COLOR },
    [],
  );
}

/** A value that the event or the more block around it hands over, for example `position`. */
export function argument(name: string, kind: ValueKind): BlockDescription {
  return describeBlock({ opCode: "getArg", spec: name, ...VALUE_TYPES[kind] }, []);
}

/** A text from the author's own file `strings.xml`. */
export function stringResource(name: string): BlockDescription {
  return describeBlock({ opCode: "getResStr", spec: name, type: "s", color: 0xff7c83db | 0 }, []);
}

// ---------------------------------------------------------------------------------------------
// Blocks of the author

export type CustomBlockDescription = Pick<CustomBlock, "name" | "spec" | "code"> &
  Partial<CustomBlock> & {
    /** The shape, in the same letters as `Block.type`. The file with the custom blocks leaves it out. */
    type: string;
  };

/** A block from the author's own collection. */
export function customBlock(
  { name, type, spec, color = 0, paletteColor = 0 }: CustomBlockDescription,
  ...values: BlockValue[]
): BlockDescription {
  return describeBlock(
    { opCode: name, type, spec, color: color || paletteColor || OTHER_COLOR },
    values,
  );
}

const RETURN_TYPES = {
  text: { written: "String", type: "s", typeName: "" },
  number: { written: "double", type: "d", typeName: "" },
  boolean: { written: "boolean", type: "b", typeName: "" },
  map: { written: "a|Map", type: "a", typeName: "Map" },
  listOfTexts: { written: "l|List String", type: "l", typeName: "List String" },
  listOfMaps: { written: "l|List Map", type: "l", typeName: "List Map" },
} as const;

export interface MoreBlockDescription {
  /** The name and the values, for example `showPlants %m.listview.list %s.title`. */
  spec: string;
  returns: keyof typeof RETURN_TYPES | null;
  blocks: BlockDescription[];
}

export function moreBlock(
  spec: string,
  blocks: BlockDescription[],
  returns: MoreBlockDescription["returns"] = null,
): MoreBlockDescription {
  return { spec, returns, blocks };
}

/** Runs a more block, or takes the value that it returns. */
export function callMoreBlock(
  { spec, returns }: MoreBlockDescription,
  ...values: BlockValue[]
): BlockDescription {
  const { type, typeName } = returns ? RETURN_TYPES[returns] : { type: " ", typeName: "" };
  return describeBlock({ opCode: "definedFunc", spec, type, typeName }, values);
}

// ---------------------------------------------------------------------------------------------
// Scripts

const COMPONENT_TYPES = {
  Intent: 1,
  SharedPreferences: 2,
  Calendar: 3,
  Vibrator: 4,
  Timer: 5,
  Firebase: 6,
  Dialog: 7,
  MediaPlayer: 8,
  ObjectAnimator: 10,
  FilePicker: 16,
  RequestNetwork: 17,
} as const;

export type ComponentKind = keyof typeof COMPONENT_TYPES;

export interface ComponentDescription {
  kind: ComponentKind;
  id: string;
  /** For example the name of the file of a SharedPreferences component. */
  parameters: string[];
}

export function component(
  kind: ComponentKind,
  id: string,
  ...parameters: string[]
): ComponentDescription {
  return { kind, id, parameters };
}

const EVENT_TYPES = { view: 1, component: 2, activity: 3, drawerView: 4 } as const;

export interface ScriptDescription {
  /** `null` for the script that is always there. */
  event: { eventType: number; targetType: number } | null;
  targetId: string;
  eventName: string;
  blocks: BlockDescription[];
}

/** Runs when the activity starts. */
export function onCreate(blocks: BlockDescription[]): ScriptDescription {
  return { event: null, targetId: "onCreate", eventName: "initializeLogic", blocks };
}

/** An event of the activity itself, for example `onBackPressed`. */
export function activityEvent(eventName: string, blocks: BlockDescription[]): ScriptDescription {
  const event = { eventType: EVENT_TYPES.activity, targetType: 0 };
  return { event, targetId: eventName, eventName, blocks };
}

/** An event of a view, for example `viewEvent("Button", "save", "onClick", [])`. */
export function viewEvent(
  className: ViewClass,
  id: string,
  eventName: string,
  blocks: BlockDescription[],
): ScriptDescription {
  const event = { eventType: EVENT_TYPES.view, targetType: VIEW_TYPES[className] };
  return { event, targetId: id, eventName, blocks };
}

/** An event of a view in the drawer. */
export function drawerViewEvent(
  className: ViewClass,
  id: string,
  eventName: string,
  blocks: BlockDescription[],
): ScriptDescription {
  const event = { eventType: EVENT_TYPES.drawerView, targetType: VIEW_TYPES[className] };
  return { event, targetId: `_drawer_${id}`, eventName, blocks };
}

export function componentEvent(
  kind: ComponentKind,
  id: string,
  eventName: string,
  blocks: BlockDescription[],
): ScriptDescription {
  const event = { eventType: EVENT_TYPES.component, targetType: COMPONENT_TYPES[kind] };
  return { event, targetId: id, eventName, blocks };
}

const FIRST_BLOCK_ID = 10;

/**
 * Gives every block a number and links them, in the order that Sketchware Pro saves them: a block,
 * its values, the blocks inside it, and then the next one.
 */
export function numberBlocks(script: BlockDescription[]): Block[] {
  const saved: Block[] = [];

  const addStack = (stack: BlockDescription[]): number => {
    let first = -1;
    let previous: Block | null = null;
    for (const description of stack) {
      const added = add(description);
      if (previous) previous.nextBlock = Number(added.id);
      else first = Number(added.id);
      previous = added;
    }
    return first;
  };

  const add = (description: BlockDescription): Block => {
    const { opCode, spec, type, typeName, color, values, inside, otherwise } = description;
    const added: Block = {
      id: String(FIRST_BLOCK_ID + saved.length),
      opCode,
      spec,
      type,
      typeName,
      color,
      parameters: [],
      subStack1: -1,
      subStack2: -1,
      nextBlock: -1,
    };
    saved.push(added);
    added.parameters = values.map((value) =>
      typeof value === "object" ? `@${add(value).id}` : String(value),
    );
    added.subStack1 = addStack(inside);
    added.subStack2 = addStack(otherwise);
    return added;
  };

  addStack(script);
  return saved;
}

// ---------------------------------------------------------------------------------------------
// Files

/** The files of a project by path. Change them to make a damaged one, then use `packSwb`. */
export function swbFiles(description: SwbDescription): SwbFiles {
  const { settings, buildSettings, rootLayouts, customBlocks, permissions, localLibraries } =
    description;
  const written: Record<string, Uint8Array | string> = {
    project: projectText(description),
    "data/file": screensText(description),
    "data/view": layoutsText(description),
    "data/logic": logicText(description),
    "data/resource": resourcesText(description.resources),
    "data/library": librariesText(description.libraries),
    ...(customBlocks && { "data/custom_blocks": customBlocksText(customBlocks) }),
    ...(permissions && { "data/permission": toJson(permissions) }),
    ...(localLibraries && { "data/local_library": toJson(localLibraries.map(sortKeys)) }),
    ...(settings && { "data/project_config": toJson(settings) }),
    ...(buildSettings && { "data/build_config": toJson(buildSettings) }),
    ...(rootLayouts && { "data/view_root": rootLayoutsText(rootLayouts) }),
    ...resourceFiles(description.resources),
    ...description.files,
  };
  return Object.fromEntries(
    Object.entries(written).map(([path, content]) => [
      path,
      typeof content === "string" ? new TextEncoder().encode(content) : content,
    ]),
  );
}

function projectText({ info = {}, resources }: SwbDescription): string {
  const colors = info.colors ?? {};
  return toJson({
    ...(resources?.icon && { custom_icon: true }),
    ...(info.isIconAdaptive && { isIconAdaptive: true }),
    sc_ver_code: info.versionCode ?? "1",
    my_ws_name: info.projectName ?? "Sample",
    color_accent: colors.accent ?? 0xff2196f3 | 0,
    my_app_name: info.appName ?? "Sample",
    sc_ver_name: info.versionName ?? "1.0",
    sc_id: info.id ?? "601",
    color_primary: colors.primary ?? 0xff2196f3 | 0,
    color_control_highlight: colors.controlHighlight ?? 0x202196f3,
    color_control_normal: colors.controlNormal ?? 0xff2196f3 | 0,
    my_sc_reg_dt: (info.createdAt ?? "2026-01-01T12:00:00").replace(/\D/g, ""),
    sketchware_ver: info.sketchwareVersion ?? 150,
    my_sc_pkg_name: info.packageName ?? "com.example.sample",
    color_primary_dark: colors.primaryDark ?? 0xff1976d2 | 0,
  });
}

/** The section files are a line with `@name`, followed by one line for each entry. */
function section(name: string, lines: string[]): string {
  return [`@${name}`, ...lines, ""].join("\n");
}

const ORIENTATIONS = ["portrait", "landscape", "both"];
const KEYBOARD_SETTINGS = ["unspecified", "visible", "hidden"];

function screensOf(description: SwbDescription): ScreenDescription[] {
  return description.screens ?? [{ name: "main" }];
}

function screensText(description: SwbDescription): string {
  const line = (fileName: string, fileType: number, screen: Partial<ScreenDescription> = {}) =>
    toJson({
      fileName,
      fileType,
      keyboardSetting: KEYBOARD_SETTINGS.indexOf(screen.keyboard ?? "unspecified"),
      options:
        (screen.toolbar ? 1 : 0) |
        (screen.fullscreen ? 2 : 0) |
        (screen.drawer ? 4 : 0) |
        (screen.fab ? 8 : 0),
      orientation: ORIENTATIONS.indexOf(screen.orientation ?? "both"),
      theme: -1,
    });

  const screens = screensOf(description);
  const drawers = screens.filter((screen) => screen.drawer);
  return (
    section(
      "activity",
      screens.map((screen) => line(screen.name, 0, screen)),
    ) +
    section("customview", [
      ...(description.customViews ?? []).map((name) => line(name, 1)),
      ...drawers.map((screen) => line(`_drawer_${screen.name}`, 2)),
    ])
  );
}

function layoutsText(description: SwbDescription): string {
  const layouts = Object.entries(description.layouts ?? {}).map(
    ([name, views]) => section(name, savedViews(views).map(toJson)) + "\n",
  );
  const fabs = screensOf(description).map(({ name, fab }) => {
    const properties = typeof fab === "object" ? fab : {};
    return section(`${name}.xml_fab`, [toJson(savedFab(properties))]) + "\n";
  });
  return [...layouts, ...fabs].join("");
}

function savedViews(views: ViewDescription[], parent = "root", parentType = 0): SavedObject[] {
  const saved = views.map((child, index) => savedView(child, index, parent, parentType));
  const inside = views.flatMap((child) =>
    savedViews(child.children, child.id, VIEW_TYPES[child.className]),
  );
  return [...saved, ...inside];
}

function savedFab(properties: ViewProperties): SavedObject {
  const button = view("FloatingActionButton", "_fab", {
    resName: "NONE",
    margin: 16,
    layoutGravity: Gravity.right | Gravity.bottom,
    ...properties,
  });
  return { ...savedView(button, 0), preId: undefined, parentType: -1, preParentType: 0 };
}

const NO_COLOR = 0xffffff;

function savedView(
  { className, id, properties: given }: ViewDescription,
  index: number,
  parent?: string,
  parentType = 0,
): SavedObject {
  const { margin = 0, padding = 0 } = given;
  return sortKeys({
    id,
    preId: id,
    type: VIEW_TYPES[className],
    parent,
    parentType,
    preParentType: parentType,
    index,
    preIndex: index,
    convert: given.convert ?? "",
    customView: given.customView ?? "",
    inject: given.inject ?? "",
    parentAttributes: { ...given.parentAttributes },
    alpha: given.alpha ?? 1,
    translationX: given.translationX ?? 0,
    translationY: given.translationY ?? 0,
    scaleX: given.scaleX ?? 1,
    scaleY: given.scaleY ?? 1,
    enabled: Number(given.enabled ?? true),
    clickable: Number(given.clickable ?? true),
    checked: Number(given.checked ?? false),
    spinnerMode: given.spinnerMode ?? 1,
    dividerHeight: given.dividerHeight ?? 1,
    choiceMode: given.choiceMode ?? 0,
    progress: given.progress ?? 0,
    max: given.max ?? 100,
    progressStyle: given.progressStyle ?? "?android:progressBarStyle",
    indeterminate: given.indeterminate ?? "false",
    firstDayOfWeek: given.firstDayOfWeek ?? 1,
    adSize: given.adSize ?? "",
    adUnitId: given.adUnitId ?? "",
    layout: sortKeys({
      width: given.width ?? WRAP_CONTENT,
      height: given.height ?? WRAP_CONTENT,
      orientation: given.orientation ?? -1,
      gravity: given.gravity ?? 0,
      layoutGravity: given.layoutGravity ?? 0,
      marginLeft: given.marginLeft ?? margin,
      marginTop: given.marginTop ?? margin,
      marginRight: given.marginRight ?? margin,
      marginBottom: given.marginBottom ?? margin,
      paddingLeft: given.paddingLeft ?? padding,
      paddingTop: given.paddingTop ?? padding,
      paddingRight: given.paddingRight ?? padding,
      paddingBottom: given.paddingBottom ?? padding,
      weight: given.weight ?? 0,
      weightSum: given.weightSum ?? 0,
      backgroundColor: given.backgroundColor ?? NO_COLOR,
      borderColor: given.borderColor ?? 0xff008dcd | 0,
      backgroundResource: given.backgroundResource,
      backgroundResColor: given.backgroundResColor,
    }),
    text: sortKeys({
      text: given.text ?? "",
      textSize: given.textSize ?? 12,
      textColor: given.textColor ?? 0xff000000 | 0,
      resTextColor: given.resTextColor,
      textType: given.textType ?? 0,
      textFont: given.textFont ?? "default_font",
      hint: given.hint ?? "",
      hintColor: given.hintColor ?? 0xff607d8b | 0,
      resHintColor: given.resHintColor,
      singleLine: Number(given.singleLine ?? false),
      line: given.line ?? 0,
      inputType: given.inputType ?? 1,
      imeOption: given.imeOption ?? 0,
    }),
    image: sortKeys({
      resName: given.resName ?? "default_image",
      scaleType: given.scaleType ?? "CENTER",
      rotate: given.rotate ?? 0,
    }),
  });
}

const VARIABLE_TYPES = { boolean: 0, number: 1, text: 2, map: 3, own: 6 };

function logicText(description: SwbDescription): string {
  const activities = Object.entries(description.logic ?? {});
  const text = (name: string, lines: string[]) =>
    lines.length > 0 ? `${section(name, lines)}\n` : "";
  const typedNames = (names: Record<string, keyof typeof VARIABLE_TYPES> = {}) =>
    Object.entries(names).map(([name, kind]) => `${VARIABLE_TYPES[kind]}:${name}`);

  return [
    ...activities.map(([java, logic]) => text(`${java}_var`, typedNames(logic.variables))),
    ...activities.map(([java, logic]) => text(`${java}_list`, typedNames(logic.lists))),
    ...activities.map(([java, { moreBlocks = [] }]) =>
      text(
        `${java}_func`,
        moreBlocks.map((entry) => {
          const { name, values } = moreBlockParts(entry);
          return `${name}:${name}${values}`;
        }),
      ),
    ),
    ...activities.map(([java, { components = [] }]) =>
      text(`${java}_components`, components.map(savedComponent).map(toJson)),
    ),
    ...activities.map(([java, { scripts = [] }]) =>
      text(
        `${java}_events`,
        scripts.flatMap(({ event, targetId, eventName }) =>
          event ? [toJson(sortKeys({ ...event, targetId, eventName }))] : [],
        ),
      ),
    ),
    ...activities.flatMap(([java, { scripts = [], moreBlocks = [] }]) => [
      ...scripts.map(({ targetId, eventName, blocks }) =>
        text(`${java}_${targetId}_${eventName}`, blockLines(blocks)),
      ),
      ...moreBlocks.map((entry) =>
        text(`${java}_${moreBlockParts(entry).name}_moreBlock`, blockLines(entry.blocks)),
      ),
    ]),
  ].join("");
}

function blockLines(blocks: BlockDescription[]): string[] {
  return numberBlocks(blocks).map((saved) => toJson(sortKeys({ ...saved })));
}

/** The type that a more block returns is part of its name: `total[double]`. */
function moreBlockParts({ spec, returns }: MoreBlockDescription): { name: string; values: string } {
  const end = spec.indexOf(" ");
  const name = end < 0 ? spec : spec.slice(0, end);
  return {
    name: returns ? `${name}[${RETURN_TYPES[returns].written}]` : name,
    values: spec.slice(name.length),
  };
}

function savedComponent({ kind, id, parameters }: ComponentDescription): SavedObject {
  const [param1 = "", param2 = "", param3 = ""] = parameters;
  return { componentId: id, param1, param2, param3, type: COMPONENT_TYPES[kind] };
}

const RESOURCE_KINDS = ["images", "sounds", "fonts"] as const;

function resourcesText(resources: ResourcesDescription = {}): string {
  return RESOURCE_KINDS.map((kind) =>
    section(
      kind,
      Object.keys(resources[kind] ?? {}).map((resFullName) => {
        const resName = resFullName.slice(0, resFullName.lastIndexOf("."));
        return toJson({ resFullName, resName, resType: 1 });
      }),
    ),
  ).join("");
}

function resourceFiles(resources: ResourcesDescription = {}): Record<string, Uint8Array> {
  const files: Record<string, Uint8Array> = {};
  if (resources.icon) files["resources/icons/icon.png"] = resources.icon;
  for (const kind of RESOURCE_KINDS) {
    files[`resources/${kind}/.nomedia`] = new Uint8Array();
    for (const [name, content] of Object.entries(resources[kind] ?? {})) {
      files[`resources/${kind}/${name}`] = content;
    }
  }
  return files;
}

function librariesText(libraries: SwbDescription["libraries"] = {}): string {
  const names = {
    firebaseDB: "firebase",
    compat: "compat",
    admob: "admob",
    googleMap: "googleMap",
  };
  return Object.entries(names)
    .map(([name, key], libType) => {
      const library = libraries[key as keyof ProjectLibraries] ?? {};
      return section(name, [
        toJson({
          adUnits: (library.adUnits ?? []).map(sortKeys),
          appId: library.appId ?? "",
          ...(library.configurations && { configurations: library.configurations as SavedObject }),
          data: library.data ?? "",
          libType,
          reserved1: library.reserved1 ?? "",
          reserved2: library.reserved2 ?? "",
          reserved3: library.reserved3 ?? "",
          testDevices: (library.testDevices ?? []).map((deviceId) => ({ deviceId })),
          useYn: (library.enabled ?? name === "compat") ? "Y" : "N",
        }),
      ]);
    })
    .join("");
}

function customBlocksText(customBlocks: CustomBlockDescription[]): string {
  return toJson(
    customBlocks.map(({ name, spec, spec2 = "", code, color = 0, paletteColor = 0 }) => ({
      code,
      color,
      name,
      paletteColor,
      spec,
      spec2,
    })),
  );
}

function rootLayoutsText(rootLayouts: Record<string, RootView>): string {
  return toJson(
    Object.fromEntries(
      Object.entries(rootLayouts).map(([name, { className, attributes }]) => [
        name,
        { class_name: className, attributes },
      ]),
    ),
  );
}

// ---------------------------------------------------------------------------------------------
// JSON the way Java writes it

type SavedValue = string | number | boolean | null | undefined | SavedValue[] | SavedObject;
interface SavedObject {
  [key: string]: SavedValue;
}

function sortKeys<T extends object>(value: T): SavedObject {
  return Object.fromEntries(
    Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)),
  ) as SavedObject;
}

/** Numbers that are written with a decimal point, because they are not whole numbers in Java. */
const DECIMAL_KEYS = new Set([
  "alpha",
  "scaleX",
  "scaleY",
  "translationX",
  "translationY",
  "color_accent",
  "color_primary",
  "color_primary_dark",
  "color_control_highlight",
  "color_control_normal",
]);

function toJson(value: SavedValue): string {
  // These characters only occur inside texts, so the whole result can be changed at once.
  return jsonText(value).replace(
    /[<>&='\u2028\u2029]/g,
    (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}

function jsonText(value: SavedValue, key = ""): string {
  if (Array.isArray(value)) return `[${value.map((item) => jsonText(item)).join(",")}]`;
  if (typeof value === "object" && value !== null) {
    const members = Object.entries(value)
      .filter(([, member]) => member !== undefined && member !== null)
      .map(([name, member]) => `${JSON.stringify(name)}:${jsonText(member, name)}`);
    return `{${members.join(",")}}`;
  }
  if (typeof value === "number" && DECIMAL_KEYS.has(key)) return javaDecimal(value);
  return JSON.stringify(value ?? null);
}

/** `1` becomes `1.0` and `-16740915` becomes `-1.6740915E7`. */
function javaDecimal(value: number): string {
  if (Math.abs(value) >= 1e7) {
    const [digits = "", exponent = ""] = value.toExponential().split("e+");
    return `${digits.includes(".") ? digits : `${digits}.0`}E${exponent}`;
  }
  return Number.isInteger(value) ? `${value}.0` : String(value);
}

// ---------------------------------------------------------------------------------------------
// The archive

const ENCRYPTED_FILES = new Set([
  "project",
  "data/file",
  "data/view",
  "data/logic",
  "data/resource",
  "data/library",
]);

/** Sketchware uses this text as the key and as the initialization vector. */
const ENCRYPTION_KEY = "sketchwaresecure";

export function encrypt(content: Uint8Array): Uint8Array {
  const cipher = createCipheriv("aes-128-cbc", ENCRYPTION_KEY, ENCRYPTION_KEY);
  return new Uint8Array(Buffer.concat([cipher.update(content), cipher.final()]));
}

/** Encrypts the files that Sketchware Pro encrypts and puts everything into an archive. */
export function packSwb(files: SwbFiles): Uint8Array {
  return packArchive(encryptFiles(files));
}

/** The files as they are on a phone. */
export function encryptFiles(files: SwbFiles): SwbFiles {
  return Object.fromEntries(
    Object.entries(files).map(([path, content]) => [
      path,
      ENCRYPTED_FILES.has(path) ? encrypt(content) : content,
    ]),
  );
}

/** A zip file with these files. The same files always give the same bytes. */
export function packArchive(files: Record<string, Uint8Array>): Uint8Array {
  // A zip file has the local time, so a date in local time is the same everywhere.
  return zipSync(files, { mtime: new Date(2026, 0, 1, 12, 0, 0), level: 9 });
}
