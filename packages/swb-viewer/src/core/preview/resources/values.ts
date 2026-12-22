/** Reads the values of an app: its colors, texts, sizes and styles. */
import type { ProjectFiles } from "../../types";
import { readStringValue } from "./texts";
import { childElements, readXmlFile, textOf, type XmlElement } from "./xml";

/** Everything in the value files of a project, by name. */
export interface ResourceValues {
  /** By name, exactly as they stand in the file, so that one can refer to another. */
  colors: Map<string, string>;
  dimensions: Map<string, string>;
  strings: Map<string, string>;
  styles: Map<string, StyleResource>;
}

/** A `<style>`, with only the items that it sets itself. */
export interface StyleResource {
  parent: string;
  /** By name without `android:`. */
  items: Map<string, string>;
}

const FOLDER = "data/files/resource/values/";
const MAX_FILES = 40;

/**
 * `generated` are the files that every app has. What the author wrote counts more, and a style of
 * the author only changes the items that it names.
 */
export function readResourceValues(
  files: ProjectFiles,
  generated: readonly XmlElement[] = [],
): ResourceValues {
  const values: ResourceValues = {
    colors: new Map(),
    dimensions: new Map(),
    strings: new Map(),
    styles: new Map(),
  };
  const paths = files
    .list()
    .map((file) => file.path)
    .filter((path) => path.startsWith(FOLDER) && path.endsWith(".xml"));

  const own = paths.slice(0, MAX_FILES).map((path) => readXmlFile(files, path));
  for (const root of [...generated, ...own]) {
    if (root?.name !== "resources") continue;
    for (const element of childElements(root)) addValue(values, element);
  }
  return values;
}

function addValue(values: ResourceValues, element: XmlElement): void {
  const name = element.attributes.get("name");
  if (!name) return;
  switch (element.name === "item" ? element.attributes.get("type") : element.name) {
    case "color":
      values.colors.set(name, textOf(element).trim());
      break;
    case "dimen":
      values.dimensions.set(name, textOf(element).trim());
      break;
    case "string":
      values.strings.set(name, readStringValue(textOf(element)));
      break;
    case "style":
      values.styles.set(name, readStyle(name, element, values.styles.get(name)));
      break;
  }
}

function readStyle(name: string, element: XmlElement, known?: StyleResource): StyleResource {
  const items = new Map(known?.items);
  for (const item of childElements(element)) {
    const key = item.attributes.get("name");
    if (item.name === "item" && key) {
      items.set(key.slice(key.indexOf(":") + 1), textOf(item).trim());
    }
  }
  // `AppTheme.Dark` builds on `AppTheme` when it does not name another parent.
  const nameOfParent = name.slice(0, Math.max(0, name.lastIndexOf(".")));
  const parent = element.attributes.get("parent") ?? (nameOfParent || (known?.parent ?? ""));
  return { parent: parent.replace(/^@(?:android:)?style\//, ""), items };
}

/** A style with everything that it takes over from its parents in the project. */
export function resolveStyle(values: ResourceValues, name: string): StyleResource | null {
  const items = new Map<string, string>();
  const seen = new Set<string>();
  let next = name;
  let style = values.styles.get(next);
  while (style && !seen.has(next)) {
    seen.add(next);
    for (const [key, value] of style.items) if (!items.has(key)) items.set(key, value);
    next = style.parent;
    style = values.styles.get(next);
  }
  return seen.size > 0 ? { parent: next, items } : null;
}
