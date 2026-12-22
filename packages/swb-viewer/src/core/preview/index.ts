/** Works out what a screen looks like on a phone. */
import { SwbError } from "../errors";
import type { SwbProject } from "../types";
import { readArrangements } from "./layout/arrangement";
import { toBox } from "./layout/boxes";
import { createLayoutBuilder } from "./layout/build";
import { readFinalLayouts, type FinalLayout } from "./layout/final-layouts";
import { atMost, exactly } from "./layout/limits";
import { measure, placeChildren, type LayoutRun } from "./layout/node";
import { clamp } from "./resources/numbers";
import { createPreviewContext, readResources } from "./resources/resources";
import { readBarChanges } from "./screen/bar-changes";
import {
  buildActivity,
  buildDrawer,
  buildPhone,
  readStatusBarColor,
  type FrameParts,
} from "./screen/frame";
import type { CssColor, PreviewImage, PreviewOptions, ScreenPreview } from "./types";
import type { Size } from "./widget";

export { vectorDrawableToSvg } from "./resources/vector";
export type * from "./types";

const PHONE: Size = { width: 360, height: 740 };
const MAX_PHONE_SIZE = 10_000;
/** The height of a custom view that has nothing in it. */
const EMPTY_HEIGHT = 48;
const OTHER_VIEWS_NOTE =
  "The author changes this layout with XML, so the picture can have other views than the list.";
/** Four for each view that can be there. After that, the views keep the size that they have. */
const MAX_MEASUREMENTS = 20_000;

/**
 * Works out the picture of a screen, a custom view or a drawer. `layoutName` is a key of
 * `SwbProject.layouts`, for example `main.xml`. A name that the project does not have throws a
 * `SwbError` with the code `missing-file`.
 */
export function previewScreen(
  project: SwbProject,
  layoutName: string,
  options: PreviewOptions,
): ScreenPreview {
  const { measurer, fontFamily, showSystemBars = true } = options;
  const activity = project.activities.find((screen) => screen.layoutName === layoutName);
  const drawerOf = /^_drawer_(.*)\.xml$/.exec(layoutName)?.[1];
  const screen = activity ?? project.activities.find(({ name }) => name === drawerOf);

  const layouts = readFinalLayouts(project);
  const layout = layouts.find(layoutName) ?? (screen ? emptyLayout(layoutName) : null);
  if (!layout) {
    throw new SwbError("missing-file", `The project has no layout with the name ${layoutName}.`);
  }

  const logic = screen?.javaName ? project.logic[screen.javaName] : undefined;
  const resources = readResources(project, screen);
  const run: LayoutRun = { measurementsLeft: MAX_MEASUREMENTS, notes: new Set() };
  if (layout.note) run.notes.add(layout.note);
  if (layout.hasOtherViews) run.notes.add(OTHER_VIEWS_NOTE);
  const context = createPreviewContext(project, measurer, fontFamily, screen);
  const arrangements = readArrangements(logic);
  const builder = createLayoutBuilder(context, resources, layouts, arrangements, run);
  const parts: FrameParts = { context, resources, builder };

  const phone = sizeOfPhone(options, screen?.orientation === "landscape");
  const changes = readBarChanges(project, screen);
  changes.hidesToolbar ||= !showSystemBars;
  const statusBarColor = showSystemBars ? readStatusBarColor(screen, changes, resources) : null;
  const content = activity
    ? buildActivity(layout, activity, changes, phone, parts)
    : drawerOf === undefined
      ? builder.buildLayout(layout.file)
      : buildDrawer(layout.file, drawerOf, parts);
  const root = buildPhone(content, activity || drawerOf ? statusBarColor : null, parts);

  // Custom views, such as the rows of a list, are only as high as their content.
  const isWholeScreen = activity !== undefined || drawerOf !== undefined;
  measure(root, exactly(phone.width), isWholeScreen ? exactly(phone.height) : atMost(phone.height));
  if (root.height === 0) measure(root, exactly(phone.width), exactly(EMPTY_HEIGHT));
  placeChildren(root);
  const box = toBox(root, layouts.designOf);
  builder.finish();
  return { width: box.width, height: box.height, root: box, notes: [...run.notes] };
}

/** Finds the picture that a shape or a view names, with its file and the size that it has in the app. */
export function findImage(project: SwbProject, name: string): PreviewImage | null {
  return readResources(project).image(name);
}

/** Reads `#aarrggbb`, `@color/…`, `@android:color/…` and `?attr/…` with the colors of a project. */
export function resolveColor(project: SwbProject, value: string): CssColor | null {
  return readResources(project).color(value);
}

/** For a screen that was saved without a layout. */
function emptyLayout(name: string): FinalLayout {
  const root = { className: "LinearLayout", attributes: {} };
  return {
    file: { name, root, views: [], all: [], fab: null },
    isFromXml: false,
    hasOtherViews: false,
    note: null,
  };
}

function sizeOfPhone(
  { width = PHONE.width, height = PHONE.height }: PreviewOptions,
  isLying: boolean,
): Size {
  const size = {
    width: clamp(width, 1, MAX_PHONE_SIZE, PHONE.width),
    height: clamp(height, 1, MAX_PHONE_SIZE, PHONE.height),
  };
  return isLying && size.width < size.height ? { width: size.height, height: size.width } : size;
}
