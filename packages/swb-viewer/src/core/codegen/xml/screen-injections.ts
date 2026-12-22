/**
 * The attributes of the parts that Sketchware Pro puts around a screen: the toolbar, the layout for
 * the drawer and so on. Authors can change them for every screen.
 */
import { isObject, parseJson } from "../../parse/json";
import type { SwbProject } from "../../types";
import { readAuthorFile } from "../author-files";
import { MAX_ADDITIONS } from "../limits";

/** The parts that can have attributes of the author, as the project names them. */
type ChangeablePart =
  | "coordinatorlayout"
  | "appbarlayout"
  | "toolbar"
  | "floatingactionbutton"
  | "drawerlayout"
  | "navigationdrawer";

/** The attributes of every part, as text such as `android:elevation="4dp"`. */
export type ScreenInjections = Readonly<Record<ChangeablePart, string[]>>;

const DEFAULTS: ScreenInjections = {
  coordinatorlayout: [
    `android:layout_width="match_parent"`,
    `android:layout_height="match_parent"`,
  ],
  appbarlayout: [
    `android:layout_width="match_parent"`,
    `android:layout_height="wrap_content"`,
    `android:theme="@style/AppTheme.AppBarOverlay"`,
  ],
  toolbar: [
    `android:layout_width="match_parent"`,
    `android:layout_height="?attr/actionBarSize"`,
    `android:background="?attr/colorPrimary"`,
    `app:popupTheme="@style/AppTheme.PopupOverlay"`,
  ],
  floatingactionbutton: [],
  drawerlayout: [
    `android:layout_width="match_parent"`,
    `android:layout_height="match_parent"`,
    `tools:openDrawer="start"`,
  ],
  navigationdrawer: [
    `android:layout_width="320dp"`,
    `android:layout_height="match_parent"`,
    `android:layout_gravity="start"`,
    `android:background="#EEEEEE"`,
  ],
};

/** Reads the attributes for the parts of a screen, for example of `main`. */
export function readScreenInjections(project: SwbProject, screenName: string): ScreenInjections {
  const content = readAuthorFile(project, `data/Injection/appcompat/${screenName}`);
  const list = parseJson(content ?? "");
  if (!Array.isArray(list)) return DEFAULTS;

  const injections: ScreenInjections = {
    coordinatorlayout: [],
    appbarlayout: [],
    toolbar: [],
    floatingactionbutton: [],
    drawerlayout: [],
    navigationdrawer: [],
  };
  for (const { type, value } of list.slice(0, MAX_ADDITIONS).filter(isObject)) {
    if (isChangeablePart(type) && typeof value === "string") injections[type].push(value);
  }
  return injections;
}

function isChangeablePart(type: unknown): type is ChangeablePart {
  return typeof type === "string" && Object.hasOwn(DEFAULTS, type);
}
