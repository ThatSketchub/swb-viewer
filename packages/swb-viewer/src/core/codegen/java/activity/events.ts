/** Connects the events of an activity with the listeners of its views and components. */
import { ViewType, viewClassName } from "../../../tables/view-types";
import type { EventEntry } from "../../../types";
import { withoutMarks } from "../../marks";
import { commentToJava } from "../blocks/comments";
import { opensOtherApp } from "./activity-result";
import { componentCode, ComponentType } from "./components";
import { eventMethod, isBuiltInEvent } from "./event-methods";
import type { Listener } from "./listener";
import { drawerViewInCode, viewInCode } from "./names-in-code";
import type { ActivityScope } from "./scope";
import { listenersOfView, viewAlwaysListens } from "./view-listeners";

/** The code of all events that belong to views and components. */
export interface EventCode {
  /** The statements in `initialize`: for views, components, the drawer, and ads with Firebase Auth. */
  listeners: string[];
  /** Classes that hold the methods of an event. They stand behind the methods of the activity. */
  classes: string[];
  imports: string[];
}

/** A view or component that events belong to. */
interface EventOwner {
  /** What it is called in the code, for example `binding.button1`. */
  name: string;
  listeners: readonly Listener[];
  alwaysListens: boolean;
  /** The events that the author added, by name. */
  events: Map<string, EventEntry>;
}

const DRAWER_PREFIX = "_drawer_";

/** Their listeners stand behind all the others. */
const LAST_COMPONENTS: ReadonlySet<number> = new Set([
  ComponentType.FirebaseAuth,
  ComponentType.InterstitialAd,
]);

/** Writes the listeners of an activity, with the scripts of the author in their methods. */
export function eventCode(scope: ActivityScope): EventCode {
  const { logic, layout, screen } = scope;
  const floatingButtons = screen.hasFab
    ? [layout?.fab ?? { id: "_fab", type: ViewType.FloatingActionButton }]
    : [];
  const views = [...scope.views, ...floatingButtons].map(({ id, type }) =>
    viewOwner(viewInCode(scope, id), type),
  );
  const drawerViews = scope.drawerViews.map(({ id, type }) =>
    viewOwner(drawerViewInCode(scope, id), type),
  );
  const isLast = ({ type }: { type: number }) => LAST_COMPONENTS.has(type);
  const components = logic.components.filter((component) => !isLast(component)).map(componentOwner);
  const lastComponents = logic.components.filter(isLast).map(componentOwner);

  const ownersOf = {
    view: byName(views),
    drawerView: byName(drawerViews),
    component: byName(components),
    lastComponent: byName(lastComponents),
  };
  const ownerOf = ({ eventType, targetId, targetType }: EventEntry): EventOwner | undefined => {
    switch (eventType) {
      case 1:
        return ownersOf.view.get(viewInCode(scope, targetId));
      case 2:
        if (opensOtherApp({ type: targetType })) return undefined;
        return ownersOf[isLast({ type: targetType }) ? "lastComponent" : "component"].get(targetId);
      case 4:
        return ownersOf.drawerView.get(drawerViewInCode(scope, withoutDrawerPrefix(targetId)));
      default:
        return undefined;
    }
  };
  for (const event of logic.events) ownerOf(event)?.events.set(event.eventName, event);

  const codeOf = (owners: EventOwner[]) =>
    owners.map((owner) => ownerCode(owner, scope)).filter((code) => code !== "");
  const { listeners, classes } = separateClasses(codeOf(components));
  return {
    listeners: [codeOf(views), listeners, codeOf(drawerViews), codeOf(lastComponents)]
      .filter((codes) => codes.length > 0)
      .map((codes) => codes.join("\n\n")),
    classes,
    imports: [...views, ...components, ...drawerViews, ...lastComponents].flatMap(listenerImports),
  };
}

function viewOwner(name: string, type: number): EventOwner {
  const className = viewClassName(type);
  return {
    name,
    listeners: listenersOfView(className),
    alwaysListens: viewAlwaysListens(className),
    events: new Map(),
  };
}

function componentOwner({ id, type }: { id: string; type: number }): EventOwner {
  const code = componentCode({ type });
  return {
    name: id,
    listeners: code?.listeners ?? [],
    alwaysListens: code?.alwaysListens ?? false,
    events: new Map(),
  };
}

/** When several have the same name, the events belong to the first one. */
function byName(owners: readonly EventOwner[]): Map<string, EventOwner> {
  const map = new Map<string, EventOwner>();
  for (const owner of owners) if (!map.has(owner.name)) map.set(owner.name, owner);
  return map;
}

/** Newer projects save the id with the prefix that the view has in the code. */
function withoutDrawerPrefix(id: string): string {
  return id.startsWith(DRAWER_PREFIX) ? id.slice(DRAWER_PREFIX.length) : id;
}

function isInUse(listener: Listener, { alwaysListens, events }: EventOwner): boolean {
  return alwaysListens || listener.events.some((eventName) => events.has(eventName));
}

function listenerImports(owner: EventOwner): readonly string[] {
  if (owner.events.size === 0) return [];
  return owner.listeners
    .filter((listener) => isInUse(listener, owner))
    .flatMap(({ imports }) => imports);
}

/** All listeners of a view or component. */
function ownerCode(owner: EventOwner, scope: ActivityScope): string {
  const listeners = owner.listeners
    .filter((listener) => isInUse(listener, owner))
    .map((listener) => listenerCode(listener, owner, scope));
  const unknown = [...owner.events.values()]
    .filter(({ eventName }) => !isBuiltInEvent(eventName))
    .map((event) => scope.insteadOfScript(event.key, missingEvent(event)));
  return [...listeners, ...unknown].join("\n\n");
}

function listenerCode(listener: Listener, owner: EventOwner, scope: ActivityScope): string {
  const methods = listener.events.map((eventName) => {
    const event = owner.events.get(eventName);
    // A listener needs all of its methods, so the ones without an event stay empty.
    return event
      ? eventMethod(eventName, scope.script(event.key), event.targetId)
      : eventMethod(eventName, "");
  });
  return [
    listener.open(owner.name),
    methods.filter((method) => method !== "").join("\n\n"),
    listener.close(owner.name),
  ].join("\n");
}

/** Stands where the code of an event would be that Sketchware Pro does not bring along. */
export function missingEvent({ eventName, targetId }: EventEntry): string {
  const owner = targetId === eventName ? "" : ` of ${targetId}`;
  return commentToJava(
    `The project does not include the code for the event "${eventName}"${owner}.`,
  );
}

/** Texts that only the code of a class has. */
const DATE_DIALOG_CLASS = "DatePickerFragment";
const OTHER_CLASSES = ["FragmentStatePagerAdapter", "extends AsyncTask<String, Integer, String>"];

/**
 * Sketchware Pro looks at the text to find out which listeners are classes. There can only be one
 * dialog for a date, because the class always has the same name. The last one wins.
 */
function separateClasses(codes: readonly string[]): Pick<EventCode, "listeners" | "classes"> {
  const listeners: string[] = [];
  const others: string[] = [];
  let dateDialog = "";
  for (const code of codes) {
    const text = withoutMarks(code);
    if (text.includes(DATE_DIALOG_CLASS)) dateDialog = code;
    else if (OTHER_CLASSES.some((words) => text.includes(words))) others.push(code);
    else listeners.push(code);
  }
  return { listeners, classes: [others.join("\n\n"), dateDialog].filter((code) => code !== "") };
}
