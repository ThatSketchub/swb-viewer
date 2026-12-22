/**
 * What the libraries of Sketchware Pro add to the manifest. An app that Android Studio builds gets
 * these parts from the libraries themselves. Sketchware Pro has to write them.
 */
import { isObject, parseJson } from "../../parse/json";
import type { SwbProject } from "../../types";
import type { AppFacts } from "../facts";
import { readAuthorFile } from "../author-files";
import { xmlElement, type XmlElement } from "./element";

/** Creates an element whose attributes all start with `android:`. */
export function component(
  tag: string,
  attributes: Readonly<Record<string, string>>,
  children: XmlElement[] = [],
): XmlElement {
  return xmlElement(
    tag,
    Object.entries(attributes).map(([name, value]) => [`android:${name}`, value]),
    children,
  );
}

/** An `<intent-filter>` for these actions. */
export function intentFilter(...actions: string[]): XmlElement {
  return xmlElement(
    "intent-filter",
    [],
    actions.map((name) => component("action", { name })),
  );
}

// ---------------------------------------------------------------------------------------------
// Which libraries the app has

/** Whether the app has the libraries that need a place in the manifest. */
export interface AndroidXLibraries {
  emoji: boolean;
  lifecycle: boolean;
  workManager: boolean;
  room: boolean;
}

/**
 * The AndroidX libraries that need a place in the manifest. Most of them are there because another
 * library needs them.
 */
export function androidXLibraries(project: SwbProject, facts: AppFacts): AndroidXLibraries {
  const views = convertedViews(project);
  const hasOneOf = (...names: string[]) => names.some((name) => views.has(name));
  const excluded = excludedLibraries(project);

  const needsEmoji =
    facts.usesAppCompat || hasOneOf("LottieAnimationView", "YouTubePlayerView", "OTPView");
  const needsLifecycle =
    needsEmoji ||
    facts.usesFirebase ||
    facts.usesFirebaseMessaging ||
    facts.usesGoogleSignIn ||
    facts.usesMaps ||
    facts.usesAdMob ||
    facts.usesGlide ||
    facts.usesOkHttp ||
    hasOneOf("PatternLockView", "SwipeRefreshLayout");

  return {
    emoji: needsEmoji && !excluded.has("emoji2-1.3.0"),
    lifecycle: needsLifecycle && !excluded.has("lifecycle-process-2.6.2"),
    workManager: facts.usesAdMob && !excluded.has("work-runtime-2.7.0"),
    room: facts.usesAdMob && !excluded.has("room-runtime-2.2.5"),
  };
}

/** The class names, without their package, of the views that the author turned into another view. */
function convertedViews({ activities, customViews, layouts }: SwbProject): Set<string> {
  const names = [...activities, ...customViews].flatMap(({ layoutName, hasDrawer }) =>
    hasDrawer ? [layoutName, `_drawer_${layoutName}`] : [layoutName],
  );
  const views = names.flatMap((name) => layouts[name]?.all ?? []);
  return new Set(views.map(({ convert }) => convert.slice(convert.lastIndexOf(".") + 1)));
}

/** The libraries that the author took out of the app, by name and version. */
function excludedLibraries(project: SwbProject): Set<unknown> {
  const settings = parseJson(readAuthorFile(project, "data/excluded_library") ?? "");
  const isInUse = isObject(settings) && settings.first === true;
  return new Set(isInUse && Array.isArray(settings.second) ? settings.second : []);
}

// ---------------------------------------------------------------------------------------------
// What they add

/** What AdMob adds to the application. */
export function adMobComponents(packageName: string): XmlElement[] {
  const configChanges =
    "keyboard|keyboardHidden|orientation|screenLayout|uiMode|screenSize|smallestScreenSize";
  return [
    component("activity", {
      name: "com.google.android.gms.ads.AdActivity",
      configChanges,
      exported: "false",
      theme: "@android:style/Theme.Translucent",
    }),
    component("provider", {
      name: "com.google.android.gms.ads.MobileAdsInitProvider",
      authorities: `${packageName}.mobileadsinitprovider`,
      exported: "false",
      initOrder: "100",
    }),
    component("service", {
      name: "com.google.android.gms.ads.AdService",
      enabled: "true",
      exported: "false",
    }),
    component("activity", {
      name: "com.google.android.gms.ads.OutOfContextTestingActivity",
      configChanges,
      exported: "false",
    }),
  ];
}

/** What the AndroidX libraries add to the application. */
export function androidXComponents(libraries: AndroidXLibraries, packageName: string) {
  return [
    ...(libraries.room ? [roomService()] : []),
    ...startupProvider(libraries, packageName),
    ...(libraries.workManager ? workManagerComponents() : []),
  ];
}

function roomService(): XmlElement {
  return component("service", {
    name: "androidx.room.MultiInstanceInvalidationService",
    directBootAware: "true",
    exported: "false",
  });
}

function startupProvider(libraries: AndroidXLibraries, packageName: string): XmlElement[] {
  const initializers = [
    ...(libraries.emoji ? ["androidx.emoji2.text.EmojiCompatInitializer"] : []),
    ...(libraries.lifecycle ? ["androidx.lifecycle.ProcessLifecycleInitializer"] : []),
    ...(libraries.workManager ? ["androidx.work.WorkManagerInitializer"] : []),
  ];
  if (initializers.length === 0) return [];
  return [
    component(
      "provider",
      {
        name: "androidx.startup.InitializationProvider",
        authorities: `${packageName}.androidx-startup`,
        exported: "false",
      },
      initializers.map((name) => component("meta-data", { name, value: "androidx.startup" })),
    ),
  ];
}

function workManagerComponents(): XmlElement[] {
  const alarms = "androidx.work.impl.background.systemalarm";
  const alarmsAreOn = "@bool/enable_system_alarm_service_default";

  const service = (name: string, enabled: string, more: Record<string, string>) =>
    component("service", { name, directBootAware: "false", enabled, ...more });
  const receiver = (
    name: string,
    enabled: string,
    more: Record<string, string>,
    actions: string[],
  ) =>
    component(
      "receiver",
      { name, directBootAware: "false", enabled, ...more },
      actions.length > 0 ? [intentFilter(...actions)] : [],
    );
  const alarmReceiver = (name: string, enabled: string, ...actions: string[]) =>
    receiver(`${alarms}.${name}`, enabled, { exported: "false" }, actions);

  return [
    service(`${alarms}.SystemAlarmService`, alarmsAreOn, { exported: "false" }),
    service(
      "androidx.work.impl.background.systemjob.SystemJobService",
      "@bool/enable_system_job_service_default",
      { exported: "true", permission: "android.permission.BIND_JOB_SERVICE" },
    ),
    service(
      "androidx.work.impl.foreground.SystemForegroundService",
      "@bool/enable_system_foreground_service_default",
      { exported: "false" },
    ),
    receiver(
      "androidx.work.impl.utils.ForceStopRunnable$BroadcastReceiver",
      "true",
      { exported: "false" },
      [],
    ),
    alarmReceiver(
      "ConstraintProxy$BatteryChargingProxy",
      "false",
      "android.intent.action.ACTION_POWER_CONNECTED",
      "android.intent.action.ACTION_POWER_DISCONNECTED",
    ),
    alarmReceiver(
      "ConstraintProxy$BatteryNotLowProxy",
      "false",
      "android.intent.action.BATTERY_OKAY",
      "android.intent.action.BATTERY_LOW",
    ),
    alarmReceiver(
      "ConstraintProxy$StorageNotLowProxy",
      "false",
      "android.intent.action.DEVICE_STORAGE_LOW",
      "android.intent.action.DEVICE_STORAGE_OK",
    ),
    alarmReceiver(
      "ConstraintProxy$NetworkStateProxy",
      "false",
      "android.net.conn.CONNECTIVITY_CHANGE",
    ),
    alarmReceiver(
      "RescheduleReceiver",
      "false",
      "android.intent.action.BOOT_COMPLETED",
      "android.intent.action.TIME_SET",
      "android.intent.action.TIMEZONE_CHANGED",
    ),
    alarmReceiver("ConstraintProxyUpdateReceiver", alarmsAreOn, `${alarms}.UpdateProxies`),
    receiver(
      "androidx.work.impl.diagnostics.DiagnosticsReceiver",
      "true",
      { exported: "true", permission: "android.permission.DUMP" },
      ["androidx.work.diagnostics.REQUEST_DIAGNOSTICS"],
    ),
  ];
}

/** What Firebase adds to the application, with the parts that the app uses. */
export function firebaseComponents(facts: AppFacts, packageName: string): XmlElement[] {
  const registrars = [
    ...(facts.usesFirebaseAuth ? ["auth.FirebaseAuthRegistrar"] : []),
    ...(facts.usesFirebaseDatabase ? ["database.DatabaseRegistrar"] : []),
    ...(facts.usesFirebaseStorage ? ["storage.StorageRegistrar"] : []),
    ...(facts.usesFirebaseMessaging ? ["iid.Registrar"] : []),
  ];
  return [
    component("provider", {
      name: "com.google.firebase.provider.FirebaseInitProvider",
      authorities: `${packageName}.firebaseinitprovider`,
      exported: "false",
      initOrder: "100",
    }),
    component(
      "service",
      {
        name: "com.google.firebase.components.ComponentDiscoveryService",
        exported: "false",
      },
      registrars.map((registrar) =>
        component("meta-data", {
          name: `com.google.firebase.components:com.google.firebase.${registrar}`,
          value: "com.google.firebase.components.ComponentRegistrar",
        }),
      ),
    ),
  ];
}

/** What Firebase Cloud Messaging adds to the application. */
export function firebaseMessagingComponents(): XmlElement[] {
  const messageFilter = component("intent-filter", { priority: "-500" }, [
    component("action", { name: "com.google.firebase.MESSAGING_EVENT" }),
  ]);
  return [
    component(
      "service",
      {
        name: "com.google.firebase.messaging.FirebaseMessagingService",
        exported: "false",
      },
      [messageFilter],
    ),
    component(
      "receiver",
      {
        name: "com.google.firebase.iid.FirebaseInstanceIdReceiver",
        exported: "true",
        permission: "com.google.android.c2dm.permission.SEND",
      },
      [intentFilter("com.google.android.c2dm.intent.RECEIVE")],
    ),
  ];
}

/** What signing in with a Google account adds to the application. */
export function googleSignInComponents(): XmlElement[] {
  return [
    component("activity", {
      name: "com.google.android.gms.auth.api.signin.internal.SignInHubActivity",
      excludeFromRecents: "true",
      exported: "false",
      theme: "@android:style/Theme.Translucent.NoTitleBar",
    }),
    component("service", {
      name: "com.google.android.gms.auth.api.signin.RevocationBoundService",
      exported: "true",
      permission: "com.google.android.gms.auth.api.signin.permission.REVOCATION_NOTIFICATION",
    }),
  ];
}
