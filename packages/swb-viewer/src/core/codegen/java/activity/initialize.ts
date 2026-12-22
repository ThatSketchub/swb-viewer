/** `initialize`, which prepares the views and components, and `initializeLogic` with its script. */
import { ViewType } from "../../../tables/view-types";
import type { ViewNode } from "../../../types";
import { withoutMarks } from "../../marks";
import { componentCode, typedValue } from "./components";
import type { EventCode } from "./events";
import { classInCode, hasField, viewInCode } from "./names-in-code";
import type { ActivityScope } from "./scope";
import { screenParts } from "./screen-parts";

/** Since this version of Android, an app draws behind the bars of the system. */
const EDGE_TO_EDGE_SDK = 35;

/** The method that finds the views, prepares the components and connects the listeners. */
export function initializeMethod(scope: ActivityScope, events: EventCode): string[] {
  const { isFragment, logic, facts } = scope;
  return [
    `private void initialize(Bundle _savedInstanceState${isFragment ? ", View _view" : ""}) {`,
    ...typedStatements(scope),
    ...screenParts(scope).flatMap(({ initialize }) => initialize),
    ...scope.views.filter(hasField).flatMap((view) => findView(scope, view)),
    ...(facts.usesViewBinding ? [] : scope.drawerViews.filter(hasField).map(findDrawerView)),
    ...logic.components.flatMap(
      (component) =>
        componentCode(component)?.initialize?.(component.id, typedValue(component)) ?? [],
    ),
    ...(facts.targetSdk >= EDGE_TO_EDGE_SDK && !isFragment ? [makeRoomForBars(scope), ""] : []),
    ...events.listeners.flatMap((code) => ["", code]),
    "}",
  ];
}

/** Whole lines that the author typed into a block. */
function typedStatements({ blocks }: ActivityScope): string[] {
  return blocks
    .filter(({ opCode }) => opCode === "addInitializer")
    .map(({ parameters }) => parameters[0] ?? "")
    .filter((statement) => statement.trim() !== "");
}

/** With view binding, only the statements that go beyond finding the view are left. */
function findView(scope: ActivityScope, view: ViewNode): string[] {
  const { facts, isFragment } = scope;
  const find = `${view.id} = ${isFragment ? "_view." : ""}findViewById(R.id.${view.id});`;
  const more = prepareView(classInCode(view), view.id, viewInCode(scope, view.id));
  if (!facts.usesViewBinding) return [find, ...more];
  return more.length === 0 ? [] : ["", ...more];
}

function prepareView(className: string, id: string, name: string): string[] {
  switch (className) {
    case "WebView":
      return [
        `${name}.getSettings().setJavaScriptEnabled(true);`,
        `${name}.getSettings().setSupportZoom(true);`,
      ];
    case "MapView":
      return [`${name}.onCreate(_savedInstanceState);`, ""];
    case "VideoView":
      return [
        `MediaController ${id}_controller = new MediaController(this);`,
        `${name}.setMediaController(${id}_controller);`,
      ];
    default:
      return [];
  }
}

function findDrawerView({ id }: ViewNode): string {
  return `_drawer_${id} = _nav_view.findViewById(R.id.${id});`;
}

function makeRoomForBars({ screen, facts, views }: ActivityScope): string {
  const hasBottomNavigation = views.some(({ type }) => type === ViewType.BottomNavigationView);
  const appBar = screen.hasToolbar && facts.usesAppCompat ? "findViewById(R.id._app_bar)" : "null";
  return `SketchwareUtil.applyEdgeToEdgeInsets(this, ${screen.hasDrawer}, ${hasBottomNavigation}, ${appBar});`;
}

/** The method with the script that runs when the activity starts. */
export function firstScriptMethod(scope: ActivityScope): string[] {
  const script = scope.script("onCreate_initializeLogic");
  const oldScript = scope.script("initializeLogic_initializeLogic");
  // Older versions had a second event of this kind. Code behind a `return` could never run.
  const code = oldScript === "" || returns(oldScript) ? script : `${oldScript}\n${script}`;
  return [
    `private void initializeLogic(Bundle _savedInstanceState${scope.isFragment ? ", View _view" : ""}) {`,
    ...(code === "" ? [] : [code]),
    "}",
  ];
}

function returns(script: string): boolean {
  return withoutMarks(script)
    .split("\n")
    .some((line) => line.trim() === "return;");
}
