/** What an app uses, worked out from its settings, components, views and blocks. */
import type { Block, SwbProject, ViewNode } from "../types";

/** What the generated files have to know about the whole app. */
export interface AppFacts {
  /** AppCompat and Material Components. */
  usesAppCompat: boolean;
  /** The Material 3 theme and its toolbar instead of the ones of AppCompat. */
  usesMaterial3: boolean;
  /** Generated code reaches views through a binding class instead of `findViewById`. */
  usesViewBinding: boolean;
  usesFirebase: boolean;
  usesFirebaseAuth: boolean;
  usesFirebaseDatabase: boolean;
  usesFirebaseStorage: boolean;
  usesFirebaseMessaging: boolean;
  /** Signing in with a Google account. */
  usesGoogleSignIn: boolean;
  usesAdMob: boolean;
  usesMaps: boolean;
  usesGlide: boolean;
  usesOkHttp: boolean;
  usesTextToSpeech: boolean;
  usesSpeechRecognition: boolean;
  /** The app takes pictures, so it needs a file provider. */
  usesCamera: boolean;
  /** A web page, a map or a YouTube player, which show nothing without the INTERNET permission. */
  hasOnlineViews: boolean;
  /** Empty when the project does not set one. */
  adMobAppId: string;
  /** The ad units are Google's own test units when the project does not set any. */
  bannerAdUnitId: string;
  interstitialAdUnitId: string;
  rewardedAdUnitId: string;
  adTestDevices: string[];
  targetSdk: number;
  /** The permissions that the components, blocks and libraries need. Without the author's own. */
  permissions: ReadonlySet<string>;
  /** By class name, for example `MainActivity`. */
  activities: ReadonlyMap<string, ActivityFacts>;
}

/** What one activity of the app has and needs. */
export interface ActivityFacts {
  hasDrawer: boolean;
  usesFirebaseAuth: boolean;
  /** The permissions that this activity needs because of its own components and blocks. */
  permissions: ReadonlySet<string>;
}

/** The parts of `AppFacts` that are simply on or off. */
type AppSwitch = {
  [Key in keyof AppFacts]: AppFacts[Key] extends boolean ? Key : never;
}[keyof AppFacts];

interface Needs {
  permissions?: readonly string[];
  turnsOn?: readonly AppSwitch[];
}

const DEFAULT_TARGET_SDK = 37;

const INTERNET = "android.permission.INTERNET";
const READ_STORAGE = "android.permission.READ_EXTERNAL_STORAGE";
const WRITE_STORAGE = "android.permission.WRITE_EXTERNAL_STORAGE";
const ONLINE = [INTERNET, "android.permission.ACCESS_NETWORK_STATE"];

const FIREBASE_AUTH_COMPONENT = 12;

const CAMERA: Needs = {
  permissions: ["android.permission.CAMERA", READ_STORAGE, WRITE_STORAGE],
  turnsOn: ["usesCamera", "usesAppCompat"],
};

/** What a component needs, by the number of its type. */
const COMPONENT_NEEDS: ReadonlyMap<number, Needs> = new Map<number, Needs>([
  // Vibrator
  [4, { permissions: ["android.permission.VIBRATE"] }],
  // Firebase Database
  [6, { permissions: ONLINE, turnsOn: ["usesFirebaseDatabase"] }],
  [FIREBASE_AUTH_COMPONENT, { turnsOn: ["usesFirebaseAuth"] }],
  // Firebase Storage
  [14, { permissions: [READ_STORAGE, WRITE_STORAGE], turnsOn: ["usesFirebaseStorage"] }],
  // Camera
  [15, CAMERA],
  // File picker
  [16, { permissions: [READ_STORAGE] }],
  // Request network
  [17, { permissions: ONLINE, turnsOn: ["usesOkHttp"] }],
  // Text to speech
  [18, { turnsOn: ["usesTextToSpeech"] }],
  // Speech to text
  [19, { permissions: ["android.permission.RECORD_AUDIO"], turnsOn: ["usesSpeechRecognition"] }],
  // Bluetooth connect
  [
    20,
    {
      permissions: [
        "android.permission.BLUETOOTH",
        "android.permission.BLUETOOTH_ADMIN",
        "android.permission.BLUETOOTH_CONNECT",
        "android.permission.BLUETOOTH_SCAN",
      ],
    },
  ],
  // Location manager
  [21, { permissions: ["android.permission.ACCESS_FINE_LOCATION"] }],
  // Firebase Cloud Messaging
  [30, { permissions: [INTERNET], turnsOn: ["usesFirebaseMessaging"] }],
  // Google sign-in
  [31, { turnsOn: ["usesGoogleSignIn"] }],
  // A second camera component, which Sketchware Pro treats like the first one
  [35, CAMERA],
]);

/** Blocks that read from the storage of the phone. */
const READING_BLOCKS: ReadonlySet<string> = new Set([
  "fileutilread",
  "fileutilisexist",
  "fileutillistdir",
  "fileutilisdir",
  "fileutilisfile",
  "fileutillength",
  "fileutilStartsWith",
  "fileutilEndsWith",
  "fileutilGetLastSegmentPath",
  "getJpegRotate",
  "setImageFilePath",
]);

/** Blocks that change something in the storage of the phone. */
const WRITING_BLOCKS: ReadonlySet<string> = new Set([
  "fileutilwrite",
  "fileutilcopy",
  "fileutilcopydir",
  "fileutilmove",
  "fileutildelete",
  "fileutilmakedir",
  "resizeBitmapFileRetainRatio",
  "resizeBitmapFileToSquare",
  "resizeBitmapFileToCircle",
  "resizeBitmapFileWithRoundedBorder",
  "cropBitmapFileFromCenter",
  "rotateBitmapFile",
  "scaleBitmapFile",
  "skewBitmapFile",
  "setBitmapFileColorFilter",
  "setBitmapFileBrightness",
  "setBitmapFileContrast",
]);

/** Blocks whose needs count for the app but not for the activity that they are in. */
const APP_WIDE_BLOCKS: ReadonlyMap<string, Needs> = new Map<string, Needs>([
  ["setImageUrl", { permissions: [INTERNET], turnsOn: ["usesGlide"] }],
  ["webViewLoadUrl", { permissions: ONLINE }],
  ["YTPVSetListener", { permissions: ONLINE }],
  ["YTPVSetListenerAutoplay", { permissions: ONLINE }],
]);

const ONLINE_VIEW_CLASSES: ReadonlySet<string> = new Set([
  "WebView",
  "MapView",
  "YouTubePlayerView",
]);

const FACTS_BY_PROJECT = new WeakMap<SwbProject, AppFacts>();

/**
 * Goes through the whole project once and remembers the result, because every generated file asks for
 * it and a project never changes after it was read.
 */
export function collectAppFacts(project: SwbProject): AppFacts {
  let facts = FACTS_BY_PROJECT.get(project);
  if (!facts) {
    facts = workOutFacts(project);
    FACTS_BY_PROJECT.set(project, facts);
  }
  return facts;
}

function workOutFacts(project: SwbProject): AppFacts {
  const { admob, compat, firebase, googleMap } = project.libraries;
  const permissions = new Set<string>();
  const activities = new Map<string, ActivityFacts>();

  const facts: AppFacts = {
    usesAppCompat: compat.enabled,
    usesMaterial3: compat.enabled && compat.configurations.material3 === true,
    usesViewBinding: project.settings.enable_viewbinding === "true",
    usesFirebase: firebase.enabled,
    usesFirebaseAuth: false,
    usesFirebaseDatabase: false,
    usesFirebaseStorage: false,
    usesFirebaseMessaging: false,
    usesGoogleSignIn: false,
    usesAdMob: admob.enabled,
    usesMaps: googleMap.enabled,
    usesGlide: false,
    usesOkHttp: false,
    usesTextToSpeech: false,
    usesSpeechRecognition: false,
    usesCamera: false,
    hasOnlineViews: viewsOfEveryScreen(project).some(hasOnlineView),
    adMobAppId: admob.enabled ? admob.appId : "",
    bannerAdUnitId: adUnitId(admob.enabled ? admob.reserved1 : "", "6300978111"),
    interstitialAdUnitId: adUnitId(admob.enabled ? admob.reserved2 : "", "1033173712"),
    rewardedAdUnitId: adUnitId(admob.enabled ? admob.reserved3 : "", "5224354917"),
    adTestDevices: admob.enabled ? [...admob.testDevices] : [],
    targetSdk: targetSdkOf(project.settings.target_sdk),
    permissions,
    activities,
  };

  const add = (needs: Needs | undefined, ...receivers: Set<string>[]) => {
    for (const name of needs?.turnsOn ?? []) facts[name] = true;
    for (const permission of needs?.permissions ?? []) {
      for (const receiver of receivers) receiver.add(permission);
    }
  };

  if (firebase.enabled || admob.enabled || googleMap.enabled) {
    add({ permissions: ONLINE }, permissions);
  }

  for (const screen of project.activities) {
    if (!screen.className || !screen.javaName) continue;
    const own = new Set<string>();
    const logic = project.logic[screen.javaName];
    const components = logic?.components ?? [];

    for (const component of components) add(COMPONENT_NEEDS.get(component.type), permissions, own);
    for (const block of Object.values(logic?.scripts ?? {}).flat()) {
      add(APP_WIDE_BLOCKS.get(block.opCode), permissions);
      add(needsOfBlock(block), permissions, own);
    }

    activities.set(screen.className, {
      hasDrawer: screen.hasDrawer,
      usesFirebaseAuth: components.some(({ type }) => type === FIREBASE_AUTH_COMPONENT),
      permissions: own,
    });
  }
  return facts;
}

const NEEDS_CALLING: Needs = { permissions: ["android.permission.CALL_PHONE"] };
const NEEDS_READING: Needs = { permissions: [READ_STORAGE] };
const NEEDS_WRITING: Needs = { permissions: [READ_STORAGE, WRITE_STORAGE] };

function needsOfBlock({ opCode, parameters }: Block): Needs | undefined {
  if (READING_BLOCKS.has(opCode)) return NEEDS_READING;
  if (WRITING_BLOCKS.has(opCode)) return NEEDS_WRITING;
  if (opCode === "intentSetAction" && parameters[1] === "ACTION_CALL") return NEEDS_CALLING;
  return undefined;
}

/**
 * A drawer only counts while its activity has it switched on, unless the project also lists the
 * layout as a custom view.
 */
function viewsOfEveryScreen(project: SwbProject): ViewNode[][] {
  return [...project.activities, ...project.customViews]
    .flatMap(({ layoutName, hasDrawer }) =>
      hasDrawer ? [layoutName, `_drawer_${layoutName}`] : [layoutName],
    )
    .map((name) => project.layouts[name]?.views ?? []);
}

function hasOnlineView(views: readonly ViewNode[]): boolean {
  const waiting = [...views];
  for (let view = waiting.pop(); view; view = waiting.pop()) {
    if (ONLINE_VIEW_CLASSES.has(view.convert.slice(view.convert.lastIndexOf(".") + 1))) return true;
    for (const child of view.children) waiting.push(child);
  }
  return false;
}

/** The project saves an ad unit as `name : id`. */
function adUnitId(saved: string, testUnit: string): string {
  if (saved === "") return `ca-app-pub-3940256099942544/${testUnit}`;
  return saved.slice(saved.lastIndexOf(" : ") + 3);
}

function targetSdkOf(setting: string | undefined): number {
  return setting && /^[+-]?\d{1,9}$/.test(setting) ? Number(setting) : DEFAULT_TARGET_SDK;
}
