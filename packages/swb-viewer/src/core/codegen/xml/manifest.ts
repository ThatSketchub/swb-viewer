import { parseJson } from "../../parse/json";
import type { ScreenFile, SwbProject } from "../../types";
import { collectAppFacts, type AppFacts } from "../facts";
import type { GeneratedFile } from "../types";
import { runCommands } from "../apply-commands";
import { readAuthorFile } from "../author-files";
import { MAX_PACKAGE_NAME, MAX_SCREENS } from "../limits";
import { withLineFeeds } from "../marks";
import { readCommands } from "./commands";
import { printXml, xmlElement, type XmlAttribute, type XmlElement } from "./element";
import {
  addComponents,
  attributesForScreen,
  attributesNamed,
  readManifestInjections,
  type ManifestInjections,
} from "./manifest-injections";
import {
  adMobComponents,
  androidXComponents,
  androidXLibraries,
  component,
  firebaseComponents,
  firebaseMessagingComponents,
  googleSignInComponents,
  intentFilter,
  type AndroidXLibraries,
} from "./manifest-libraries";

/** The manifest of the app, `AndroidManifest.xml`. */
export function manifestToXml(project: SwbProject): GeneratedFile {
  const facts = collectAppFacts(project);
  return runCommands(generateManifest(project, facts), readCommands(project, facts));
}

/** Everything that the parts of the manifest are made from. */
interface Sources {
  project: SwbProject;
  facts: AppFacts;
  libraries: AndroidXLibraries;
  injections: ManifestInjections;
  packageName: string;
}

/** The same without the changes that the author's commands make. */
export function generateManifest(project: SwbProject, facts: AppFacts): GeneratedFile {
  const packageName = project.info.packageName.slice(0, MAX_PACKAGE_NAME);
  const sources: Sources = {
    project,
    facts,
    libraries: androidXLibraries(project, facts),
    injections: readManifestInjections(project),
    packageName,
  };
  const manifest = xmlElement(
    "manifest",
    [
      ["xmlns:android", "http://schemas.android.com/apk/res/android"],
      ["package", packageName],
    ],
    [...permissionElements(sources), ...queryElements(facts), applicationElement(sources)],
  );
  const text = addComponents(printXml(manifest), sources.injections).replaceAll(
    "${applicationId}",
    () => packageName,
  );
  return {
    path: "app/src/main/AndroidManifest.xml",
    language: "xml",
    // Sketchware Pro starts the file with an empty line.
    text: `\n${withLineFeeds(text)}`,
    spans: [],
  };
}

// ---------------------------------------------------------------------------------------------
// Permissions and queries

const INTERNET = "android.permission.INTERNET";
const WAKE_LOCK = "android.permission.WAKE_LOCK";
const NETWORK_STATE = "android.permission.ACCESS_NETWORK_STATE";

/** The order in which Sketchware Pro writes the permissions that it adds by itself. */
const PERMISSIONS = [
  "android.permission.CALL_PHONE",
  "android.permission.VIBRATE",
  NETWORK_STATE,
  "android.permission.CAMERA",
  "android.permission.READ_EXTERNAL_STORAGE",
  "android.permission.WRITE_EXTERNAL_STORAGE",
  "android.permission.RECORD_AUDIO",
  "android.permission.BLUETOOTH",
  "android.permission.BLUETOOTH_ADMIN",
  "android.permission.BLUETOOTH_CONNECT",
  "android.permission.BLUETOOTH_SCAN",
  "android.permission.ACCESS_FINE_LOCATION",
];

function permissionElements({ project, facts, libraries, injections }: Sources): XmlElement[] {
  const needsInternet = facts.permissions.has(INTERNET) || facts.hasOnlineViews;
  const names = new Set([
    ...(needsInternet ? [INTERNET] : []),
    ...PERMISSIONS.filter((name) => facts.permissions.has(name)),
    ...project.permissions,
    ...(facts.usesAdMob ? ["com.google.android.gms.permission.AD_ID"] : []),
    ...(libraries.workManager
      ? [
          WAKE_LOCK,
          NETWORK_STATE,
          "android.permission.RECEIVE_BOOT_COMPLETED",
          "android.permission.FOREGROUND_SERVICE",
        ]
      : []),
    ...(facts.usesFirebaseMessaging
      ? [WAKE_LOCK, "com.google.android.c2dm.permission.RECEIVE"]
      : []),
  ]);
  const typed = attributesNamed(injections, "_application_permissions");
  return [
    ...[...names].map((name) => component("uses-permission", { name })),
    ...typed.map((attributes) => xmlElement("uses-permission", [attributes])),
  ];
}

/** Since Android 11, an app has to say which other apps it wants to find. */
function queryElements(facts: AppFacts): XmlElement[] {
  const { usesAdMob, usesTextToSpeech, usesSpeechRecognition } = facts;
  if (!usesAdMob && !usesTextToSpeech && !usesSpeechRecognition) return [];

  const intent = (...children: XmlElement[]) => xmlElement("intent", [], children);
  const action = (name: string) => component("action", { name });
  const isLimited = facts.targetSdk >= 30;
  const intents = [
    ...(usesAdMob
      ? [
          intent(
            action("android.intent.action.VIEW"),
            component("category", { name: "android.intent.category.BROWSABLE" }),
            component("data", { scheme: "https" }),
          ),
          intent(action("android.support.customtabs.action.CustomTabsService")),
        ]
      : []),
    ...(usesTextToSpeech && isLimited ? [intent(action("android.intent.action.TTS_SERVICE"))] : []),
    ...(usesSpeechRecognition && isLimited
      ? [intent(action("android.speech.RecognitionService"))]
      : []),
  ];
  return [xmlElement("queries", [], intents)];
}

// ---------------------------------------------------------------------------------------------
// The application

function applicationElement(sources: Sources): XmlElement {
  const { project, facts, libraries, packageName } = sources;
  const activities = project.activities.slice(0, MAX_SCREENS);
  return xmlElement("application", applicationAttributes(sources), [
    ...activities
      .filter((screen) => !screen.name.includes("_fragment"))
      .map((screen) => screenElement(screen, sources)),
    ...(activities.some((screen) => screen.name === "debug") ? [] : [debugScreen()]),
    ...(facts.usesAdMob ? adMobComponents(packageName) : []),
    ...androidXComponents(libraries, packageName),
    ...serviceComponents(facts, packageName),
    ...authorComponents(sources),
  ]);
}

function applicationAttributes({ project, facts, injections }: Sources): XmlAttribute[] {
  const { settings, buildSettings } = project;
  const typed = attributesNamed(injections, "_application_attrs");
  const attributes: XmlAttribute[] = [
    ["android:allowBackup", "true"],
    ["android:icon", "@mipmap/ic_launcher"],
    ["android:label", "@string/app_name"],
    ["android:name", settings.app_class || ".SketchApplication"],
  ];
  if (facts.targetSdk >= 28) attributes.push(["android:requestLegacyExternalStorage", "true"]);
  if (buildSettings.no_http_legacy !== "true") {
    attributes.push(["android:usesCleartextTraffic", "true"]);
  }
  attributes.push(...typed);
  if (!typed.some((text) => text.includes("android:theme"))) {
    attributes.push(["android:theme", "@style/AppTheme"]);
  }
  return attributes;
}

function screenElement(screen: ScreenFile, { facts, injections }: Sources): XmlElement {
  const className = screen.className ?? "";
  const isLauncher = screen.name === injections.launcher;
  const typed = attributesForScreen(injections, className);

  const defaults: [name: string, value: string | undefined][] = [
    [
      "android:configChanges",
      "orientation|screenSize|keyboardHidden|smallestScreenSize|screenLayout",
    ],
    ["android:hardwareAccelerated", "true"],
    ["android:supportsPictureInPicture", "true"],
    ["android:theme", screenTheme(screen, facts)],
    ["android:screenOrientation", screen.orientation === "both" ? undefined : screen.orientation],
    ["android:windowSoftInputMode", keyboardMode(screen, facts)],
    // Since Android 12, what other apps can start has to say so.
    ["android:exported", isLauncher && facts.targetSdk >= 31 ? "true" : undefined],
  ];
  const attributes: XmlAttribute[] = [["android:name", `.${className}`], ...typed];
  for (const [name, value] of defaults) {
    const isTyped = typed.some((text) => text.includes(name));
    if (value !== undefined && !isTyped) attributes.push([name, value]);
  }
  return xmlElement("activity", attributes, isLauncher ? [launcherFilter()] : []);
}

function screenTheme(
  { isFullscreen, hasToolbar }: ScreenFile,
  { usesAppCompat }: AppFacts,
): string | undefined {
  if (usesAppCompat) return isFullscreen ? "@style/AppTheme.FullScreen" : undefined;
  if (isFullscreen) return hasToolbar ? "@style/NoStatusBar" : "@style/FullScreen";
  return hasToolbar ? undefined : "@style/NoActionBar";
}

function keyboardMode({ keyboard }: ScreenFile, { targetSdk }: AppFacts): string | undefined {
  const modes = [
    ...(keyboard === "visible" ? ["stateVisible"] : []),
    ...(keyboard === "hidden" ? ["stateHidden"] : []),
    ...(targetSdk >= 35 ? ["adjustResize"] : []),
  ];
  return modes.length > 0 ? modes.join("|") : undefined;
}

function launcherFilter(): XmlElement {
  const filter = intentFilter("android.intent.action.MAIN");
  filter.children.push(component("category", { name: "android.intent.category.LAUNCHER" }));
  return filter;
}

/** The screen that shows why an app stopped. Sketchware Pro adds it to every app. */
function debugScreen(): XmlElement {
  return component("activity", {
    name: ".DebugActivity",
    screenOrientation: "portrait",
    theme: "@style/AppTheme.DebugActivity",
  });
}

/** What Google's services and the camera need. */
function serviceComponents(facts: AppFacts, packageName: string): XmlElement[] {
  const setting = (name: string, value: string) => component("meta-data", { name, value });
  const usesGoogleServices = facts.usesFirebase || facts.usesAdMob || facts.usesMaps;
  const adMobAppId = facts.usesAdMob ? facts.adMobAppId : "";
  return [
    ...(usesGoogleServices
      ? [setting("com.google.android.gms.version", "@integer/google_play_services_version")]
      : []),
    ...(facts.usesFirebase ? firebaseComponents(facts, packageName) : []),
    ...(facts.usesCamera ? [fileProvider(packageName)] : []),
    ...(adMobAppId ? [setting("com.google.android.gms.ads.APPLICATION_ID", adMobAppId)] : []),
    ...(facts.usesMaps
      ? [setting("com.google.android.geo.API_KEY", "@string/google_maps_key")]
      : []),
    ...(facts.usesFirebaseMessaging ? firebaseMessagingComponents() : []),
    ...(facts.usesGoogleSignIn ? googleSignInComponents() : []),
  ];
}

function fileProvider(packageName: string): XmlElement {
  return component(
    "provider",
    {
      authorities: `${packageName}.provider`,
      name: "androidx.core.content.FileProvider",
      exported: "false",
      grantUriPermissions: "true",
    },
    [
      component("meta-data", {
        name: "android.support.FILE_PROVIDER_PATHS",
        resource: "@xml/provider_paths",
      }),
    ],
  );
}

/** The activities, services and receivers that the author wrote in Java. */
function authorComponents({ project, facts, injections }: Sources): XmlElement[] {
  const legacyHttp = project.buildSettings.no_http_legacy || "false";
  return [
    ...namesIn(project, "data/java").map((name) => authorActivity(name, injections, facts)),
    ...(legacyHttp === "false"
      ? [component("uses-library", { name: "org.apache.http.legacy", required: "false" })]
      : []),
    ...namesIn(project, "data/service").map((name) =>
      component("service", { name, enabled: "true" }),
    ),
    ...namesIn(project, "data/broadcast").map((name) => {
      const exported: Record<string, string> = facts.targetSdk >= 31 ? { exported: "true" } : {};
      return component("receiver", { name, ...exported }, [intentFilter(name)]);
    }),
  ];
}

function namesIn(project: SwbProject, path: string): string[] {
  const list = parseJson(readAuthorFile(project, path) ?? "");
  return Array.isArray(list) ? list.filter((name) => typeof name === "string") : [];
}

function authorActivity(
  name: string,
  injections: ManifestInjections,
  { targetSdk }: AppFacts,
): XmlElement {
  const typed = attributesNamed(injections, name);
  const isTyped = (text: string) => typed.some((value) => value.includes(text));
  // Sketchware Pro does not notice a `configChanges` that comes together with the name.
  const hasConfigChanges = typed.some(
    (value) => value.includes("android:configChanges=") && !value.includes("android:name="),
  );
  const isExported = isTyped("<intent-filter") && !isTyped("android:exported=") && targetSdk >= 31;

  const attributes: XmlAttribute[] = [...typed];
  if (!isTyped("android:name=")) attributes.push(["android:name", name]);
  if (!hasConfigChanges) attributes.push(["android:configChanges", "orientation|screenSize"]);
  if (isExported) attributes.push(["android:exported", "true"]);
  return xmlElement("activity", attributes);
}
