/** Asks for the permissions that the user of the app has to agree to. */
import type { ActivityScope } from "./scope";

/** Permissions that Android does not give to an app without asking, in the order of the code. */
const PERMISSIONS_TO_ASK_FOR = [
  "CALL_PHONE",
  "CAMERA",
  "READ_EXTERNAL_STORAGE",
  "WRITE_EXTERNAL_STORAGE",
  "RECORD_AUDIO",
  "ACCESS_FINE_LOCATION",
];

/** The permissions as they stand in the code, for example `Manifest.permission.CAMERA`. */
export function permissionsToAskFor(scope: ActivityScope): string[] {
  const removals = new Map<string, number>();
  for (const name of permissionsInBlocks(scope, "removePermission")) {
    removals.set(name, (removals.get(name) ?? 0) + 1);
  }
  // Every block removes a permission once, also when it is there several times.
  return allPermissions(scope).filter((name) => {
    const left = removals.get(name) ?? 0;
    if (left > 0) removals.set(name, left - 1);
    return left === 0;
  });
}

/** The imports are there even when blocks remove all the permissions again. */
export function permissionImports(scope: ActivityScope): string[] {
  if (allPermissions(scope).length === 0) return [];
  const appCompat = ["androidx.core.content.ContextCompat", "androidx.core.app.ActivityCompat"];
  return [
    "android.Manifest",
    "android.content.pm.PackageManager",
    ...(scope.facts.usesAppCompat ? appCompat : []),
  ];
}

function allPermissions(scope: ActivityScope): string[] {
  const needed = scope.facts.activities.get(scope.className)?.permissions;
  return [
    ...permissionsInBlocks(scope, "addPermission"),
    ...PERMISSIONS_TO_ASK_FOR.filter((name) => needed?.has(`android.permission.${name}`)).map(
      (name) => `Manifest.permission.${name}`,
    ),
  ];
}

function permissionsInBlocks({ blocks }: ActivityScope, blockOpCode: string): string[] {
  return blocks
    .filter(({ opCode }) => opCode === blockOpCode)
    .map(({ parameters }) => parameters[0] ?? "")
    .filter((name) => name.trim() !== "")
    .map((name) => (name.startsWith("Manifest") ? name : `Manifest.permission.${name}`));
}

/** Runs `initializeLogic` as soon as the app has all the permissions. */
export function askForPermissions(permissions: string[], usesAppCompat: boolean): string[] {
  if (permissions.length === 0) return [START_LOGIC];

  const list = permissions.join(", ");
  if (usesAppCompat) {
    const isMissing = permissions.map(
      (name) =>
        `ContextCompat.checkSelfPermission(this, ${name}) == PackageManager.PERMISSION_DENIED`,
    );
    return [
      "",
      `if (${isMissing.join("\n|| ")}) {`,
      `ActivityCompat.requestPermissions(this, new String[] {${list}}, 1000);`,
      "} else {",
      START_LOGIC,
      "}",
    ];
  }

  const isMissing = permissions.map(
    (name) => `checkSelfPermission(${name}) == PackageManager.PERMISSION_DENIED`,
  );
  return [
    "",
    // Older versions of Android gave all the permissions when the app was installed.
    "if (Build.VERSION.SDK_INT >= 23) {",
    `if (${isMissing.join("\n||")}) {`,
    `requestPermissions(new String[] {${list}}, 1000);`,
    "} else {",
    START_LOGIC,
    "}",
    "} else {",
    START_LOGIC,
    "}",
  ];
}

const START_LOGIC = "initializeLogic(_savedInstanceState);";

/** Starts the app once the user has answered. */
export const PERMISSION_ANSWER_METHOD: readonly string[] = [
  "@Override",
  "public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {",
  "super.onRequestPermissionsResult(requestCode, permissions, grantResults);",
  "if (requestCode == 1000) {",
  "initializeLogic(null);",
  "}",
  "}",
];
