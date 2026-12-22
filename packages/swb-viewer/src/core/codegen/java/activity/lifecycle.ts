/** The methods for the events of the activity itself, such as `onBackPressed`. */
import { ViewType } from "../../../tables/view-types";
import type { EventEntry } from "../../../types";
import { inHashMapOrder } from "../../java-text";
import { eventMethod, isBuiltInEvent } from "./event-methods";
import { missingEvent } from "./events";
import { viewInCode } from "./names-in-code";
import type { ActivityScope } from "./scope";

/** An event whose script holds imports. It goes to the top of the file. */
const IMPORT_EVENT = "Import";

/** Events that other parts of the file take care of. */
const HANDLED_ELSEWHERE: ReadonlySet<string> = new Set(["initializeLogic", "onActivityResult"]);

const TAB_TITLE_EVENT = "onTabLayoutNewTabAdded";

/** Returns the title of a tab. It overrides nothing, so there is no `@Override`. */
export const TAB_TITLE_METHOD = `public CharSequence ${TAB_TITLE_EVENT}(int _position) {`;

/** The code of the events that belong to the activity itself. */
export interface LifecycleCode {
  /** The lines of the `Import` event, or `null` when the author did not add it. */
  imports: string | null;
  methods: string;
}

/** Writes the methods for these events, also the ones that every activity needs. */
export function lifecycleCode(scope: ActivityScope): LifecycleCode {
  // When an event is there twice, the last script counts.
  const events = new Map(
    scope.logic.events.flatMap((event) =>
      event.eventType === 3 ? [[event.eventName, event] as const] : [],
    ),
  );
  const codes = [...events.values()].map((event) => ({
    name: event.eventName,
    code: event.eventName === IMPORT_EVENT ? "" : methodOf(event, scope),
  }));
  for (const [name, statements] of defaultEvents(scope)) {
    if (!events.has(name)) codes.push({ name, code: eventMethod(name, statements) });
  }

  const importAt = codes.findIndex(({ name }) => name === IMPORT_EVENT);
  const before = joinCodes(codes.slice(0, Math.max(0, importAt)));
  const after = joinCodes(codes.slice(importAt + 1));
  const importEvent = events.get(IMPORT_EVENT);
  if (!importEvent) return { imports: null, methods: after };
  return {
    imports: scope.script(importEvent.key).replace(/^\n+/, ""),
    // Sketchware Pro takes the imports out from between the methods, but not the lines around them.
    methods: [before && `${before}\n`, after && `\n${after}`]
      .filter((code) => code !== "")
      .join("\n"),
  };
}

function joinCodes(codes: readonly { code: string }[]): string {
  return codes
    .map(({ code }) => code)
    .filter((code) => code !== "")
    .join("\n\n");
}

function methodOf(event: EventEntry, scope: ActivityScope): string {
  const { eventName, key } = event;
  if (HANDLED_ELSEWHERE.has(eventName)) return "";
  if (eventName === TAB_TITLE_EVENT) {
    return [TAB_TITLE_METHOD, scope.script(key) || 'return "";', "}"].join("\n");
  }
  if (!isBuiltInEvent(eventName)) return scope.insteadOfScript(key, missingEvent(event));
  return eventMethod(eventName, scope.script(key));
}

const MAP_VIEW_EVENTS = ["onStart", "onResume", "onPause", "onStop", "onDestroy"];

/** The events of the activity that an ad has to know about, with the method to call. */
const AD_VIEW_EVENTS = new Map([
  ["onResume", "resume"],
  ["onPause", "pause"],
  ["onDestroy", "destroy"],
]);

/** What the views of the screen need. A script of the author takes the place of these statements. */
function defaultEvents(scope: ActivityScope): Map<string, string> {
  const statements = new Map<string, string>();
  const add = (event: string, lines: string[]) => {
    if (!statements.has(event)) statements.set(event, lines.join("\n"));
  };

  if (scope.screen.hasDrawer && !scope.facts.usesViewBinding) {
    add("onBackPressed", [
      "if (_drawer.isDrawerOpen(GravityCompat.START)) {",
      "_drawer.closeDrawer(GravityCompat.START);",
      "} else {",
      "super.onBackPressed();",
      "}",
    ]);
  }
  for (const { id, type } of scope.views) {
    const name = viewInCode(scope, id);
    if (type === ViewType.MapView) {
      for (const event of MAP_VIEW_EVENTS) add(event, [`${name}.${event}();`]);
    } else if (type === ViewType.AdView) {
      for (const [event, method] of AD_VIEW_EVENTS) {
        add(event, [`if (${name} != null) {`, `${name}.${method}();`, "}"]);
      }
    }
  }
  return new Map(inHashMapOrder([...statements.keys()]).map((key) => [key, statements.get(key)!]));
}
