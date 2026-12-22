import { SwbError } from "../../errors";
import { ViewType } from "../../tables/view-types";
import type { LayoutFile, ScreenFile, SwbProject } from "../../types";
import { collectAppFacts, type AppFacts } from "../facts";
import { createCodeMarks } from "../marks";
import type { GeneratedFile } from "../types";
import { runCommands } from "../apply-commands";
import { readAuthorLayout } from "./author-layout";
import { readCommands } from "./commands";
import { printXml, xmlElement, type XmlAttribute, type XmlElement } from "./element";
import { frameScreen } from "./screen-frame";
import { readScreenInjections } from "./screen-injections";
import { addViews, floatingButtonElement, viewElement, type LayoutBuild } from "./view-element";

/**
 * The XML of a layout as the app gets it, for example of `main.xml`. When the author wrote a file of
 * their own for this layout, that file is the result, also when there is no such layout in the design.
 */
export function layoutToXml(project: SwbProject, layoutName: string): GeneratedFile {
  const ownFile = readAuthorLayout(project, layoutName);
  if (ownFile) return ownFile;
  if (!Object.hasOwn(project.layouts, layoutName)) {
    throw new SwbError("missing-file", `The project has no layout with the name ${layoutName}.`);
  }
  const facts = collectAppFacts(project);
  return runCommands(generateLayout(project, layoutName, facts), readCommands(project, facts));
}

/** The same without the changes that the author's commands make. */
export function generateLayout(
  project: SwbProject,
  layoutName: string,
  facts: AppFacts,
): GeneratedFile {
  const marks = createCodeMarks();
  const layout = project.layouts[layoutName];
  const xml = layout ? printXml(layoutElement(project, layout, facts), marks) : "";
  return {
    path: `app/src/main/res/layout/${layoutName}`,
    language: "xml",
    ...marks.finish(xml),
  };
}

const NAMESPACES: readonly XmlAttribute[] = [
  ["xmlns:android", "http://schemas.android.com/apk/res/android"],
  ["xmlns:app", "http://schemas.android.com/apk/res-auto"],
  ["xmlns:tools", "http://schemas.android.com/tools"],
];

function layoutElement(project: SwbProject, layout: LayoutFile, facts: AppFacts): XmlElement {
  const isForLayout = ({ layoutName }: ScreenFile) => layoutName === layout.name;
  const screen = project.activities.find(isForLayout) ?? project.customViews.find(isForLayout);
  const framedScreen = facts.usesAppCompat && screen?.kind === "activity" ? screen : null;

  const build: LayoutBuild = {
    isCustomView: !screen || screen.kind === "customView",
    bannerAdUnitId: facts.bannerAdUnitId,
    takesCollapsingToolbar: framedScreen?.hasToolbar ?? false,
    collapsingToolbar: null,
  };
  const root = rootElement(layout);
  addViews(root, layout.views, build);

  const outermost = framedScreen
    ? withFrame(project, layout, framedScreen, root, build, facts.usesMaterial3)
    : root;
  outermost.attributes.unshift(...NAMESPACES);
  return outermost;
}

function rootElement({ root }: LayoutFile): XmlElement {
  const missing = ["android:layout_width", "android:layout_height"]
    .filter((name) => root.attributes[name] === undefined)
    .map((name): XmlAttribute => [name, "match_parent"]);
  return xmlElement(root.className, [...missing, ...Object.entries(root.attributes)]);
}

function withFrame(
  project: SwbProject,
  { fab }: LayoutFile,
  screen: ScreenFile,
  root: XmlElement,
  build: LayoutBuild,
  usesMaterial3: boolean,
): XmlElement {
  const injections = readScreenInjections(project, screen.name);
  const floating: XmlElement[] = [];
  if (screen.hasFab) {
    floating.push(floatingButtonElement(fab, injections.floatingactionbutton, build));
  }
  // Authors can turn the button into a navigation bar. Then it is there without the button, too.
  if (fab?.type === ViewType.BottomNavigationView) floating.push(viewElement(fab, build));

  return frameScreen(root, {
    screen,
    usesMaterial3,
    injections,
    collapsingToolbar: build.collapsingToolbar,
    floating,
  });
}
