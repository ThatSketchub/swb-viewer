/** What the viewer shows at the moment, and how to write that down in a link. */
import type { SwbProject } from "../../core/types";

/** The pages of the viewer. `screen` is a screen or a custom view, and the others exist once. */
export type ViewerPage =
  "screen" | "images" | "sounds" | "fonts" | "customBlocks" | "details" | "source" | "files";

/** The three ways to look at a screen. */
export type ScreenTab = "design" | "blocks" | "code";

/** A place in the viewer: a page, and what is open on it. */
export interface ViewerView {
  page: ViewerPage;
  /** The name of a screen or custom view, for example `main`. Only for the page `screen`. */
  screen?: string;
  /** `design` when left out. Only for the page `screen`. */
  tab?: ScreenTab;
  /** The open script, for example `button1_onClick`. Only for the tab `blocks`. */
  script?: string;
  /** The open file. For the tab `code` and the pages `source` and `files`. */
  file?: string;
}

const PAGES: ReadonlySet<string> = new Set<ViewerPage>([
  "screen",
  "images",
  "sounds",
  "fonts",
  "customBlocks",
  "details",
  "source",
  "files",
]);
const TABS: ReadonlySet<string> = new Set<ScreenTab>(["design", "blocks", "code"]);

/** Halves of a letter. A damaged name can have one, and a link cannot hold it. */
const HALF_LETTERS = /\p{Surrogate}/gu;

/** Writes a view as a short path, for example `screen/main/blocks/button1_onClick`. */
export function formatView(view: ViewerView): string {
  const parts =
    view.page === "screen"
      ? [view.page, view.screen, view.tab ?? "design", view.script ?? view.file]
      : [view.page, view.file];
  return parts
    .filter((part) => part !== undefined && part !== "")
    .map((part) => encodeURIComponent(part!.replace(HALF_LETTERS, "\ufffd")))
    .join("/");
}

/** Reads what `formatView` wrote. `null` when the text is something else. */
export function parseView(text: string): ViewerView | null {
  let parts: string[];
  try {
    parts = text.split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    return null;
  }
  const [page = "", ...rest] = parts;
  if (!PAGES.has(page)) return null;
  if (page !== "screen") {
    return rest[0] ? { page: page as ViewerPage, file: rest[0] } : { page: page as ViewerPage };
  }

  const [screen, tab, detail] = rest;
  if (!screen) return null;
  const view: ViewerView = { page: "screen", screen };
  if (tab && TABS.has(tab)) view.tab = tab as ScreenTab;
  if (detail && view.tab === "blocks") view.script = detail;
  if (detail && view.tab === "code") view.file = detail;
  return view;
}

/**
 * The place that the viewer opens for a view, which is another one when the project does not have its
 * screen or its tab. A link can be older than the project, for example. Without a view it is the
 * first screen. Use it to know what the viewer shows before the visitor opens anything.
 */
export function fitView(project: SwbProject, view: ViewerView | null | undefined): ViewerView {
  const screens = [...project.activities, ...project.customViews];
  const first = screens[0];
  if (view && view.page !== "screen") return view;
  const screen = view && screens.find((candidate) => candidate.name === view.screen);
  if (view && screen) {
    const hasBlocks = screen.kind === "activity";
    return view.tab === "blocks" && !hasBlocks ? { ...view, tab: "design" } : view;
  }
  return first ? { page: "screen", screen: first.name, tab: "design" } : { page: "files" };
}
