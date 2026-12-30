/**
 * The project model that every other module works on.
 *
 * `parseProject` turns the files inside a project file into these plain objects. The block renderer,
 * the code generators and the screen preview only read them, and none of them changes a project.
 */

/** A color the way Android stores it: a signed 32-bit integer, `0xAARRGGBB`. */
export type ColorInt = number;

// ---------------------------------------------------------------------------------------------
// Files

/** One file of a project, without its content. */
export interface ProjectFileEntry {
  /** The path inside the project, for example `data/logic` or `resources/images/logo.png`. */
  path: string;
  /** The size of the file in bytes, uncompressed. */
  size: number;
}

/**
 * The files of a project. A file is only unpacked when something asks for it, so listing the files
 * of a large project is cheap.
 *
 * Paths always follow the layout of a current `.swb`, also when the project comes from a `.sh` or
 * from an older archive.
 */
export interface ProjectFiles {
  list(): readonly ProjectFileEntry[];
  has(path: string): boolean;
  /** The size in bytes, or `undefined` when there is no such file. */
  size(path: string): number | undefined;
  /** The content, already decrypted. Throws a `SwbError` when the file is missing or damaged. */
  bytes(path: string): Uint8Array;
  /** The content as UTF-8 text. Throws like `bytes`. */
  text(path: string): string;
}

// ---------------------------------------------------------------------------------------------
// Project

/** An opened project: everything that can be shown, and the files that it was read from. */
export interface SwbProject {
  info: ProjectInfo;
  /** The screens of the app. `main` comes first, as in Sketchware Pro. */
  activities: ScreenFile[];
  /** Layouts without an activity of their own, such as list items and dialogs. */
  customViews: ScreenFile[];
  /** Every layout by file name, for example `main.xml`, `_drawer_main.xml` or `row.xml`. */
  layouts: Record<string, LayoutFile>;
  /** The logic of every activity by Java file name, for example `MainActivity.java`. */
  logic: Record<string, ActivityLogic>;
  resources: ProjectResources;
  libraries: ProjectLibraries;
  /** Blocks that the project brings along from the author's own block collection. */
  customBlocks: CustomBlock[];
  /** Permissions that the author added by hand, for example `android.permission.INTERNET`. */
  permissions: string[];
  /** Libraries that the author added to the project. */
  localLibraries: LocalLibrary[];
  /** The project settings, for example `min_sdk` and `enable_viewbinding`. All values are text. */
  settings: Record<string, string>;
  /** The build settings, for example `java_ver`. All values are text. */
  buildSettings: Record<string, string>;
  /** Every file in the project, including the ones that the model above was read from. */
  files: ProjectFiles;
  /** Problems that did not stop the project from opening, in plain English. */
  warnings: string[];
}

/** The details of a project, as they stand in the settings of its app. */
export interface ProjectInfo {
  /** The project number in Sketchware Pro, for example `601`. */
  id: string;
  /** The name on the phone's home screen. */
  appName: string;
  /** The name in Sketchware Pro's project list. */
  projectName: string;
  packageName: string;
  versionName: string;
  versionCode: string;
  /** When the project was created, as `YYYY-MM-DDTHH:mm:ss` without a time zone. */
  createdAt: string | null;
  /** The Sketchware version that saved the project last. */
  sketchwareVersion: number | null;
  /** Where the app icon is in `SwbProject.files`, or `null` when it has the default icon. */
  iconPath: string | null;
  isIconAdaptive: boolean;
  colors: ProjectColors;
}

/** The five theme colors of a project. */
export interface ProjectColors {
  accent: ColorInt;
  primary: ColorInt;
  primaryDark: ColorInt;
  controlHighlight: ColorInt;
  controlNormal: ColorInt;
}

/** A screen of the app, a layout for use in other places, or the drawer of a screen. */
export type ScreenKind = "activity" | "customView" | "drawer";

/** A screen, a custom view or a drawer, with the settings that the author chose. */
export interface ScreenFile {
  /** The name in Sketchware Pro, for example `main` or `list_row`. */
  name: string;
  kind: ScreenKind;
  /** The layout file, for example `main.xml`. */
  layoutName: string;
  /** The Java file, for example `MainActivity.java`. Only activities have one. */
  javaName: string | null;
  /** The class name, for example `MainActivity`. Only activities have one. */
  className: string | null;
  hasToolbar: boolean;
  isFullscreen: boolean;
  hasDrawer: boolean;
  hasFab: boolean;
  orientation: "portrait" | "landscape" | "both";
  keyboard: "unspecified" | "visible" | "hidden";
}

// ---------------------------------------------------------------------------------------------
// Layouts

/** The views of a screen, a custom view or a drawer. */
export interface LayoutFile {
  /** For example `main.xml`. */
  name: string;
  /** The view that holds all the others. */
  root: RootView;
  /** The views directly under the root, in display order. */
  views: ViewNode[];
  /** Every view in the order of the file, without the floating action button. */
  all: ViewNode[];
  /** The floating action button that is saved with the layout. Only shown when the screen has one. */
  fab: ViewNode | null;
}

/** A vertical LinearLayout that fills the screen, unless the author changed it. */
export interface RootView {
  className: string;
  /** XML attributes such as `android:orientation`, in the order that they are written. */
  attributes: Record<string, string>;
}

/** A view with its properties and with the views inside it. */
export interface ViewNode {
  id: string;
  /** Sketchware's number for the kind of view: 0 is a LinearLayout, 4 a TextView, and so on. */
  type: number;
  /** The class behind `type`, for example `TextView`. */
  className: string;
  /**
   * The class that the author picked instead, for example
   * `com.google.android.material.chip.Chip`. Empty when there is none.
   */
  convert: string;
  /** The `id` of the view around it, or `root`. */
  parent: string;
  parentType: number;
  index: number;
  layout: ViewLayout;
  text: ViewText;
  image: ViewImage;
  alpha: number;
  translationX: number;
  translationY: number;
  scaleX: number;
  scaleY: number;
  enabled: boolean;
  clickable: boolean;
  checked: boolean;
  spinnerMode: number;
  dividerHeight: number;
  choiceMode: number;
  progress: number;
  max: number;
  progressStyle: string;
  indeterminate: string;
  firstDayOfWeek: number;
  adSize: string;
  adUnitId: string;
  /** The custom view that a list shows for each item, or an empty string. */
  customView: string;
  /** Extra XML attributes, one per line, as the author typed them. */
  inject: string;
  /** Extra attributes that place the view in its parent, such as `android:layout_below`. */
  parentAttributes: Record<string, string>;
  children: ViewNode[];
}

/** Sizes are in dp. A width or height of -1 is `match_parent` and -2 is `wrap_content`. */
export interface ViewLayout {
  width: number;
  height: number;
  /** 0 is horizontal, 1 is vertical and -1 means that it was never set. */
  orientation: number;
  /** An Android gravity bit field. 0 means that it was never set. */
  gravity: number;
  layoutGravity: number;
  marginLeft: number;
  marginTop: number;
  marginRight: number;
  marginBottom: number;
  paddingLeft: number;
  paddingTop: number;
  paddingRight: number;
  paddingBottom: number;
  weight: number;
  weightSum: number;
  /** `0xffffff` (fully transparent white) means that no background color was set. */
  backgroundColor: ColorInt;
  borderColor: ColorInt;
  /** The name of a background image, or `null`. */
  backgroundResource: string | null;
  /** A color resource such as `@color/primary`, or `null`. Wins over `backgroundColor`. */
  backgroundResColor: string | null;
}

/** The text and the hint of a view, and how they look. */
export interface ViewText {
  text: string;
  /** In sp. */
  textSize: number;
  /** `0xffffff` means that no color was set. */
  textColor: ColorInt;
  resTextColor: string | null;
  /** 0 normal, 1 bold, 2 italic, 3 bold italic. */
  textType: number;
  textFont: string;
  hint: string;
  hintColor: ColorInt;
  resHintColor: string | null;
  singleLine: boolean;
  /** The fixed number of lines, or 0. */
  line: number;
  inputType: number;
  imeOption: number;
}

/** The picture of a view. */
export interface ViewImage {
  /** The name of an image in the project's resources, or an empty string. */
  resName: string;
  /** An `ImageView.ScaleType` name such as `CENTER_CROP`. */
  scaleType: string;
  /** In degrees. It turns the whole view, not only a picture. */
  rotate: number;
}

// ---------------------------------------------------------------------------------------------
// Logic

/** The variables, components, events and blocks of one activity. */
export interface ActivityLogic {
  /** For example `MainActivity.java`. */
  javaName: string;
  variables: VariableEntry[];
  lists: VariableEntry[];
  components: ComponentEntry[];
  events: EventEntry[];
  moreBlocks: MoreBlockEntry[];
  /**
   * The saved blocks of every script. The key is `<target>_<event>`, for example `button1_onClick`,
   * `onCreate_initializeLogic` or `showList_moreBlock`.
   */
  scripts: Record<string, Block[]>;
}

/** A variable or a list. */
export interface VariableEntry {
  /**
   * For a variable: 0 boolean, 1 number, 2 String, 3 Map, 5 and 6 types that the author wrote.
   * For a list: 1 number, 2 String, 3 Map, 4 a type that the author wrote.
   */
  type: number;
  /** The name. For a type that the author wrote, the type comes first: `File picture`. */
  name: string;
}

/** A component such as a timer or a dialog. The meaning of the parameters depends on its type. */
export interface ComponentEntry {
  type: number;
  id: string;
  param1: string;
  param2: string;
  param3: string;
}

/** An event that the author added to an activity. */
export interface EventEntry {
  /** The key of its blocks in `ActivityLogic.scripts`. */
  key: string;
  /** 1 view, 2 component, 3 activity, 4 view in the drawer, 5 other. */
  eventType: number;
  /** The id of the view or component, or the name of an activity event. */
  targetId: string;
  /** The type number of the view or component. */
  targetType: number;
  eventName: string;
}

/** A block that the author made out of other blocks. */
export interface MoreBlockEntry {
  /** The key of its blocks in `ActivityLogic.scripts`. */
  key: string;
  name: string;
  /** The header with its arguments, for example `showList %m.view.list %s.title`. */
  spec: string;
}

/** A block in a script. */
export interface Block {
  /** Unique inside one script. */
  id: string;
  opCode: string;
  /** The text of the block, with `%s`, `%d`, `%b` and `%m.name` where the values go. */
  spec: string;
  /**
   * The shape: a space for a statement, `c` for a loop or condition, `e` for if and else, `f` for a
   * last statement, `h` for a header, `b` boolean, `d` number, `s` text, and `a`, `l`, `v`, `p` for
   * maps, lists, views and components.
   */
  type: string;
  /** What a value block returns when `type` alone does not tell, for example `List Map`. */
  typeName: string;
  color: ColorInt;
  /** One entry per value in `spec`. `@12` is the block with id 12, anything else is plain text. */
  parameters: string[];
  /** The first block inside this one, or -1. */
  subStack1: number;
  /** The first block after `else`, or -1. */
  subStack2: number;
  /** The block below this one, or -1. */
  nextBlock: number;
}

/** A block from the author's own collection. Its shape is not saved here: `Block.type` tells it. */
export interface CustomBlock {
  /** The opCode that scripts use. */
  name: string;
  spec: string;
  /** The text between the two parts of an `e` block. */
  spec2: string;
  /** Java code with a `%s` or `%1$s` for every value. */
  code: string;
  /** 0 when the block has no color of its own. */
  color: ColorInt;
  /** The color of the palette that the block is in, or 0. */
  paletteColor: ColorInt;
}

// ---------------------------------------------------------------------------------------------
// Resources and libraries

/** The pictures, sounds and fonts that a project lists. */
export interface ProjectResources {
  images: ResourceEntry[];
  sounds: ResourceEntry[];
  fonts: ResourceEntry[];
}

/** A picture, a sound or a font. */
export interface ResourceEntry {
  /** The name that blocks and views use. */
  name: string;
  /** The file name, for example `logo.png`. */
  fileName: string;
  /** Where the file is in `SwbProject.files`, or `null` when the project came without it. */
  path: string | null;
  /** Whether it is one of the pictures that Sketchware itself brings along. */
  isBuiltIn: boolean;
}

/** A library that the author added to the project. */
export interface LocalLibrary {
  name: string;
  packageName: string;
}

/** The settings of the libraries that Sketchware brings along. */
export interface ProjectLibraries {
  firebase: LibrarySettings;
  /** AppCompat and Design. */
  compat: LibrarySettings;
  admob: LibrarySettings;
  googleMap: LibrarySettings;
}

/** The settings of one library. The meaning of the reserved values depends on the library. */
export interface LibrarySettings {
  enabled: boolean;
  data: string;
  appId: string;
  reserved1: string;
  reserved2: string;
  reserved3: string;
  adUnits: { id: string; name: string }[];
  testDevices: string[];
  configurations: Record<string, unknown>;
}
