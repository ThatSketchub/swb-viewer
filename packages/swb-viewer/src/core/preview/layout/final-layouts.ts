/**
 * The layouts of a project as the app gets them. Authors can change the finished XML of a layout
 * with commands, or put a file of their own in its place.
 */
import { collectAppFacts } from "../../codegen/facts";
import { generateLayout, layoutToXml } from "../../codegen/xml/layout";
import type { LayoutFile, SwbProject, ViewNode } from "../../types";
import { childElements, parseXml, readXmlFile, type XmlElement } from "../resources/xml";
import { idOfElement, layoutFromXml } from "./xml-layout";

/** One layout with every change that the author makes to it. */
export interface FinalLayout {
  file: LayoutFile;
  /** Whether it was read from the finished XML, which has the bars of a screen in it. */
  isFromXml: boolean;
  /** Whether its views are not the ones in `SwbProject.layouts`, which the lists of views show. */
  hasOtherViews: boolean;
  /** What is not the same as in the app, or `null`. */
  note: string | null;
}

/** All layouts of one project. */
export interface FinalLayouts {
  /** `null` when neither the project nor its author has a layout with this file name. */
  find(layoutName: string): FinalLayout | null;
  /** The view in `SwbProject.layouts` that a view stands for, or `null` for one from the XML only. */
  designOf(view: ViewNode): ViewNode | null;
}

const COMMANDS_NOTE =
  "The author changes this layout with XML commands. The page Code shows the result.";
const FILE_NOTE = "The author replaces this layout with a file that the preview cannot read.";

const cache = new WeakMap<SwbProject, FinalLayouts>();

/** Reads every layout when it is asked for, and only once for a project. */
export function readFinalLayouts(project: SwbProject): FinalLayouts {
  let layouts = cache.get(project);
  if (!layouts) {
    layouts = createFinalLayouts(project);
    cache.set(project, layouts);
  }
  return layouts;
}

function createFinalLayouts(project: SwbProject): FinalLayouts {
  const known = new Map<string, FinalLayout | null>();
  /** By the views that were read from XML. */
  const designs = new WeakMap<ViewNode, ViewNode | null>();

  const readLayout = (name: string): FinalLayout | null => {
    const design = Object.hasOwn(project.layouts, name) ? project.layouts[name]! : null;
    const { root, note } = readChangedXml(project, name, design !== null);
    if (!root) return design && { file: design, isFromXml: false, hasOtherViews: false, note };

    const views = new Map(design?.all.map((view) => [view.id, view]));
    const elements = design ? elementsOf(parseXml(designedText(project, name) ?? "")) : new Map();
    const file = layoutFromXml(name, root, { views, elements });
    for (const view of file.all) {
      const isButton = view.id === design?.fab?.id;
      designs.set(view, (isButton ? design?.fab : views.get(view.id)) ?? null);
    }
    const hasOtherViews = design !== null && namesOfViews(file) !== namesOfViews(design);
    return { file, isFromXml: true, hasOtherViews, note: null };
  };

  return {
    find(name) {
      let layout = known.get(name);
      if (layout === undefined) known.set(name, (layout = readLayout(name)));
      return layout;
    },
    designOf(view) {
      const design = designs.get(view);
      return design === undefined ? view : design;
    },
  };
}

/** The names of all views in one text. Names with a `_` in front belong to the bars of a screen. */
function namesOfViews({ all }: LayoutFile): string {
  const names = all.map(({ id }) => id).filter((id) => !id.startsWith("_"));
  return names.sort().join("\n");
}

/** The XML of a layout when it is not the one of the design. The note says that it is damaged. */
function readChangedXml(
  project: SwbProject,
  name: string,
  hasDesign: boolean,
): { root: XmlElement | null; note: string | null } {
  const path = `data/files/resource/layout/${name}`;
  if (project.files.has(path)) {
    const root = readXmlFile(project.files, path);
    return { root, note: root ? null : FILE_NOTE };
  }
  if (!hasDesign) return { root: null, note: null };
  const text = changedText(project, name);
  if (text === null) return { root: null, note: null };
  const root = parseXml(text);
  return { root, note: root ? null : COMMANDS_NOTE };
}

/** The XML after the commands, or `null` when they change nothing. */
function changedText(project: SwbProject, name: string): string | null {
  const final = attempt(() => layoutToXml(project, name).text);
  return final === designedText(project, name) ? null : final;
}

/** The XML that Sketchware makes from the design. */
function designedText(project: SwbProject, name: string): string | null {
  return attempt(() => generateLayout(project, name, collectAppFacts(project)).text);
}

/** A damaged part of a project can stop the generator. The design is still there then. */
function attempt(generate: () => string): string | null {
  try {
    return generate();
  } catch {
    return null;
  }
}

/** Every element of a file by its id. */
function elementsOf(root: XmlElement | null): Map<string, XmlElement> {
  const elements = new Map<string, XmlElement>();
  const visit = (element: XmlElement) => {
    elements.set(idOfElement(element), element);
    for (const child of childElements(element)) visit(child);
  };
  if (root) visit(root);
  return elements;
}
