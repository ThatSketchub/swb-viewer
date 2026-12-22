/** Finds the pictures of a project by name, with the size that they have in the app. */
import type { ProjectFiles, SwbProject } from "../../types";
import type { PreviewImage } from "../types";
import type { Size } from "../widget";
import { readImageSize } from "./image-size";
import { parseDimension, PIXELS_PER_DP } from "./numbers";
import { drawableName } from "./references";
import { parseXml, readXmlFile, type XmlElement } from "./xml";

/** Finds pictures by name and reads each of them only once. */
export interface ImageFinder {
  image(name: string): PreviewImage | null;
  /** A drawable that the author wrote as XML. */
  drawable(name: string): XmlElement | null;
}

/** Sketchware puts every picture in `drawable-xhdpi`, which has two pixels per dp. */
const PIXELS_PER_DP_IN_SKETCHWARE = 2;

/** The name that stands for the icon of the app. No other picture can have it. */
export const APP_ICON = "mipmap/ic_launcher";

/** The folders for the author's own drawables. The one that Android would choose comes first. */
const FOLDERS: readonly (readonly [suffix: string, pixelsPerDp: number])[] = [
  ["-anydpi", 1],
  ["-xxhdpi", 3],
  ["-xxxhdpi", 4],
  ["-xhdpi", 2],
  ["-hdpi", 1.5],
  ["-mdpi", 1],
  ["", 1],
  ["-nodpi", PIXELS_PER_DP],
];

const OWN_DRAWABLE =
  /^data\/files\/resource\/drawable(-[a-z]+)?(?:-v\d+)?\/([^/]+)\.(?:xml|png|jpe?g|webp|gif)$/;

interface ImageFile {
  name: string;
  path: string;
  pixelsPerDp: number;
}

/** Looks up the pictures of a project by the name that Android knows them by. */
export function createImageFinder(project: SwbProject): ImageFinder {
  const files = listImageFiles(project);
  const images = new Map<string, PreviewImage | null>();
  const drawables = new Map<string, XmlElement | null>();

  const drawable = (name: string): XmlElement | null => {
    const known = drawables.get(name);
    if (known !== undefined) return known;
    const path = files.get(name)?.path;
    const element = path?.endsWith(".xml") ? readXmlFile(project.files, path) : null;
    drawables.set(name, element);
    return element;
  };

  const image = (name: string): PreviewImage | null => {
    // The generated code always asks for the name in small letters.
    const file = files.get(name) ?? files.get(name.toLowerCase());
    if (!file) return null;
    let found = images.get(file.name);
    if (found === undefined) {
      const start = firstFrame(drawable(file.name));
      found = readImage(project.files, (start && files.get(start)) || file);
      images.set(file.name, found);
    }
    return found && { ...found, name };
  };
  return { image, drawable };
}

function listImageFiles(project: SwbProject): Map<string, ImageFile> {
  const files = new Map<string, ImageFile>();
  const { iconPath } = project.info;
  if (iconPath) {
    const icon = { name: APP_ICON, path: iconPath, pixelsPerDp: PIXELS_PER_DP_IN_SKETCHWARE };
    files.set(APP_ICON, icon);
  }
  for (const { name, path } of project.resources.images) {
    if (path) files.set(name, { name, path, pixelsPerDp: PIXELS_PER_DP_IN_SKETCHWARE });
  }
  const own = project.files.list().flatMap(({ path }) => {
    const match = OWN_DRAWABLE.exec(path);
    const rank = match ? FOLDERS.findIndex(([suffix]) => suffix === (match[1] ?? "")) : -1;
    return rank < 0 ? [] : [{ name: match![2]!, path, rank }];
  });
  own.sort((first, second) => first.rank - second.rank);
  for (const { name, path, rank } of own) {
    if (!files.has(name)) files.set(name, { name, path, pixelsPerDp: FOLDERS[rank]![1] });
  }
  return files;
}

/** An animated picture starts with a vector picture that stands in another file. */
function firstFrame(element: XmlElement | null): string | null {
  if (element?.name !== "animated-vector") return null;
  return drawableName(element.attributes.get("android:drawable") ?? "");
}

function readImage(files: ProjectFiles, { name, path, pixelsPerDp }: ImageFile) {
  let bytes: Uint8Array;
  try {
    bytes = files.bytes(path);
  } catch {
    return null;
  }
  // Some projects have a vector picture in a file that is called `.png`.
  const isXml = path.endsWith(".xml") || bytes[0] === "<".charCodeAt(0);
  const size = isXml ? vectorSize(parseXml(new TextDecoder().decode(bytes))) : null;
  if (isXml) return size && ({ name, path, ...size, kind: "vector" } satisfies PreviewImage);

  const pixels = readImageSize(bytes);
  if (!pixels) return null;
  const width = pixels.width / pixelsPerDp;
  const height = pixels.height / pixelsPerDp;
  return { name, path, width, height, kind: "bitmap" } satisfies PreviewImage;
}

/** The size that a vector picture asks for, in dp. */
export function vectorSize(vector: XmlElement | null): Size | null {
  if (vector?.name !== "vector") return null;
  const width = parseDimension(vector.attributes.get("android:width"));
  const height = parseDimension(vector.attributes.get("android:height"));
  return width && height && width > 0 && height > 0 ? { width, height } : null;
}
