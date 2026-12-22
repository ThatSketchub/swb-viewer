/** Everything that a screen needs from the resources of a project, read once for each project. */
import type { ScreenFile, SwbProject } from "../../types";
import type { TextMeasurer } from "../../text/measure";
import type { PreviewContext, PreviewOptions } from "../types";
import { createColorReader, type ColorReader } from "./colors";
import { createDrawableReader, type Drawable } from "./drawables";
import { readGeneratedFiles } from "./generated-files";
import { createImageFinder, type ImageFinder } from "./images";
import { parseDimension } from "./numbers";
import { parseReference } from "./references";
import { unescapeText } from "./texts";
import { nameOfTheme, readTheme, type AppTheme } from "./theme";
import { readResourceValues, type ResourceValues } from "./values";
import type { XmlElement } from "./xml";

/** The resources of an app, as they are in one of its themes. */
export interface ProjectResources {
  theme: AppTheme;
  color: ColorReader;
  image: ImageFinder["image"];
  /** Reads a background, such as `@drawable/card` or `#ff0000`. */
  drawable(value: string): Drawable | null;
  /** Reads `12dp`, `@dimen/…` and `?attr/actionBarSize`, and gives the size in dp. */
  dimension(value: string | undefined): number | null;
  text(value: string): string;
}

/** What stays the same whatever the theme is. */
interface ProjectParts {
  values: ResourceValues;
  images: ImageFinder;
  manifest: XmlElement | null;
  /** By the name of the theme. */
  byTheme: Map<string, ProjectResources>;
}

const cache = new WeakMap<SwbProject, ProjectParts>();

/** `screen` is the one that the resources are for. Without it, the theme of the app counts. */
export function readResources(project: SwbProject, screen?: ScreenFile): ProjectResources {
  let parts = cache.get(project);
  if (!parts) {
    const { values, manifest } = readGeneratedFiles(project);
    parts = {
      values: readResourceValues(project.files, values),
      images: createImageFinder(project),
      manifest,
      byTheme: new Map(),
    };
    cache.set(project, parts);
  }
  const themeName = nameOfTheme(parts.manifest, screen?.className ?? null);
  let resources = parts.byTheme.get(themeName);
  if (!resources) {
    resources = createResources(project, parts, themeName);
    parts.byTheme.set(themeName, resources);
  }
  return resources;
}

function createResources(
  project: SwbProject,
  { values, images }: ProjectParts,
  themeName: string,
): ProjectResources {
  const theme = readTheme(project, values, themeName);
  const color = createColorReader({ files: project.files, values, theme });

  const dimension = (value: string | undefined, steps = 4): number | null => {
    const reference = value ? parseReference(value) : null;
    if (!reference) return parseDimension(value);
    if (reference.type === "attr" && reference.name === "actionBarSize") {
      return actionBarHeight(theme);
    }
    return steps > 0 && reference.type === "dimen"
      ? dimension(values.dimensions.get(reference.name), steps - 1)
      : null;
  };

  const text = (value: string): string => {
    const reference = parseReference(value);
    if (reference?.type !== "string") return unescapeText(value);
    return values.strings.get(reference.name) ?? value;
  };

  const drawable = createDrawableReader({ images, color, dimension: (value) => dimension(value) });
  return {
    theme,
    color,
    image: images.image,
    drawable,
    dimension: (value) => dimension(value),
    text,
  };
}

/** The height of the bar at the top of a screen in dp, on a phone that is held upright. */
export function actionBarHeight(theme: AppTheme): number {
  return theme.isMaterial3 ? 64 : 56;
}

/** What the widgets of a screen need. See `readResources` for `screen`. */
export function createPreviewContext(
  project: SwbProject,
  measurer: TextMeasurer,
  fontFamily: PreviewOptions["fontFamily"] = () => null,
  screen?: ScreenFile,
): PreviewContext {
  const resources = readResources(project, screen);
  const { image, text, color } = resources;
  return { project, measurer, fontFamily, resources, image, text, color };
}
