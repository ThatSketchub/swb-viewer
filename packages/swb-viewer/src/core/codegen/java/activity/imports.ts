/** The imports at the top of the file. */
import { ViewType } from "../../../tables/view-types";
import type { VariableEntry } from "../../../types";
import { listsWithAdapter } from "./adapters";
import { componentCode } from "./components";
import { IMPORT_VARIABLE } from "./fields";
import { inPackage } from "./java-package";
import { classInCode, hasField } from "./names-in-code";
import { permissionImports } from "./permissions";
import type { ActivityScope } from "./scope";
import { screenParts, toolbarImport } from "./screen-parts";
import { importsForView } from "./view-imports";

/** Every activity has these, also when it does not use them. */
const COMMON_IMPORTS = [
  ...inPackage(
    "android",
    "app.*",
    "os.*",
    "view.*",
    "view.View.*",
    "widget.*",
    "content.*",
    "content.res.*",
    "graphics.*",
    "graphics.drawable.*",
    "media.*",
    "net.*",
    "text.*",
    "text.style.*",
    "util.*",
    "webkit.*",
    "animation.*",
    "view.animation.*",
  ),
  ...inPackage("java", "io.*", "util.*", "util.regex.*", "text.*"),
  "org.json.*",
];

const GSON = "com.google.gson.Gson";
const GSON_WITH_TYPES = [GSON, "com.google.gson.reflect.TypeToken"];
const DECIMAL_FORMAT = ["java.text.DecimalFormat"];
const AD_REQUEST = inPackage("com.google.android.gms.ads", "AdRequest", "LoadAdError");

/** By the opCode of a block. */
const IMPORTS_BY_BLOCK: ReadonlyMap<string, readonly string[]> = new Map([
  ["toStringWithDecimal", DECIMAL_FORMAT],
  ["toStringFormat", DECIMAL_FORMAT],
  ["strToListMap", GSON_WITH_TYPES],
  ["strToListStr", GSON_WITH_TYPES],
  ["strToMap", GSON_WITH_TYPES],
  ["GsonStringToListString", GSON_WITH_TYPES],
  ["GsonStringToListNumber", GSON_WITH_TYPES],
  ["mapToStr", [GSON]],
  ["listMapToStr", [GSON]],
  ["GsonListTojsonString", [GSON]],
  ["setTypeface", ["android.graphics.Typeface"]],
  ["copyToClipboard", inPackage("android.content", "ClipData", "ClipboardManager")],
  ["fileutilGetLastSegmentPath", ["android.net.Uri"]],
  ["setImageUrl", ["com.bumptech.glide.Glide"]],
  ["interstitialAdLoad", AD_REQUEST],
  ["rewardedVideoAdLoad", AD_REQUEST],
]);

/** Views whose classes the code still names when a binding class has the fields. */
const VIEWS_WITH_IMPORTS_BESIDE_BINDING: ReadonlySet<number> = new Set([
  ViewType.WebView,
  ViewType.ListView,
  ViewType.Spinner,
  ViewType.AdView,
  ViewType.MapView,
  ViewType.TabLayout,
  ViewType.ViewPager,
  ViewType.BottomNavigationView,
  ViewType.PatternLockView,
  ViewType.SwipeRefreshLayout,
  ViewType.LottieAnimationView,
  ViewType.YoutubePlayerView,
  ViewType.CodeView,
  ViewType.RecyclerView,
]);

/** Sorted and without repetitions. `listenerImports` are the ones that the events need. */
export function importNames(scope: ActivityScope, listenerImports: readonly string[]): string[] {
  const { project, facts, logic, blocks } = scope;
  const names = [
    ...COMMON_IMPORTS,
    ...libraryImports(scope),
    ...permissionImports(scope),
    ...screenParts(scope).flatMap(({ imports }) => imports),
    ...logic.variables.flatMap(variableImports),
    ...logic.lists.flatMap(({ type }) => LIST_IMPORTS.get(type) ?? []),
    ...viewImports(scope),
    ...logic.components.flatMap((component) => componentCode(component)?.imports ?? []),
    ...listenerImports,
    ...blocks.flatMap(({ opCode }) => IMPORTS_BY_BLOCK.get(opCode) ?? []),
    ...(facts.usesViewBinding ? [`${project.info.packageName}.databinding.*`] : []),
    ...project.localLibraries
      .filter(({ packageName }) => packageName !== "")
      .map(({ packageName }) => `${packageName}.*`),
  ];
  return [...new Set(names)].filter((name) => name.trim() !== "").sort();
}

function libraryImports({ facts, screen }: ActivityScope): string[] {
  const fragmentClasses = ["Fragment", "FragmentManager", "DialogFragment"];
  const names = facts.usesAppCompat
    ? [
        "androidx.appcompat.app.AppCompatActivity",
        "androidx.annotation.*",
        ...inPackage("androidx.fragment.app", ...fragmentClasses),
      ]
    : ["android.app.Activity", ...inPackage("android.app", ...fragmentClasses)];
  if (facts.usesAppCompat && screen.name.includes("_bottomdialog_fragment")) {
    names.push("com.google.android.material.bottomsheet.BottomSheetDialogFragment");
  }
  if (facts.usesFirebase) names.push("com.google.firebase.FirebaseApp");
  if (facts.usesAdMob) names.push("com.google.android.gms.ads.MobileAds");
  return names;
}

function variableImports({ type, name }: VariableEntry): string[] {
  if (type === IMPORT_VARIABLE) return [name];
  return type === 3 ? ["java.util.HashMap"] : [];
}

/** By the type of the list: numbers, texts or maps. */
const LIST_IMPORTS: ReadonlyMap<number, readonly string[]> = new Map([
  [1, ["java.util.ArrayList"]],
  [2, ["java.util.ArrayList"]],
  [3, ["java.util.ArrayList", "java.util.HashMap"]],
]);

function viewImports(scope: ActivityScope): string[] {
  const { views, drawerViews, facts } = scope;
  const toolbarImports = [toolbarImport(facts), "androidx.annotation.NonNull"];
  const importsFor = (className: string, fullName: string) =>
    className === "Toolbar" ? toolbarImports : importsForView(className, fullName);

  return [
    ...views
      .filter(hasField)
      .filter(({ type }) => !facts.usesViewBinding || VIEWS_WITH_IMPORTS_BESIDE_BINDING.has(type))
      .flatMap((view) => importsFor(classInCode(view), view.convert)),
    // Sketchware Pro does not import the classes that an author picked for the drawer.
    ...drawerViews.filter(hasField).flatMap((view) => importsFor(classInCode(view), "")),
    ...(listsWithAdapter(scope).some(({ type }) => type === ViewType.RecyclerView)
      ? inPackage("androidx.recyclerview.widget", "LinearLayoutManager", "RecyclerView")
      : []),
  ];
}
