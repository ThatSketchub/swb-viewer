/** Turns the colors of Android's XML files into CSS colors. */
import type { ProjectFiles } from "../../types";
import type { CssColor } from "../types";
import { clamp, parseNumber } from "./numbers";
import { parseReference, type ResourceReference } from "./references";
import { defaultItem } from "./states";
import type { AppTheme } from "./theme";
import type { ResourceValues } from "./values";
import { readXmlFile } from "./xml";

/** Turns `@color/…`, `?attr/…` or `#…` into a color, or gives `null` when it is none. */
export type ColorReader = (value: string) => CssColor | null;

/** Where the names of colors are looked up. */
export interface ColorSources {
  files: ProjectFiles;
  values: ResourceValues;
  theme: AppTheme;
}

/** One color can name another one. Nobody needs more steps than this, and a circle ends here. */
const MAX_STEPS = 8;

/** Reads `#rgb`, `#aarrggbb`, `@color/…`, `@android:color/…` and `?attr/…`. */
export function createColorReader(sources: ColorSources): ColorReader {
  const read = (value: string, steps: number): CssColor | null => {
    const text = value.trim();
    if (text.startsWith("#")) return parseHexColor(text);
    if (steps === 0 || text === "") return null;
    // Older projects save the name of a color without `@color/`.
    const reference = parseReference(/^\w+$/.test(text) ? `@color/${text}` : text);
    if (!reference) return null;
    const next = lookUp(sources, reference);
    if (next !== null) return read(next, steps - 1);
    return readStateList(sources.files, reference, (inner) => read(inner, steps - 1));
  };
  return (value) => read(value, MAX_STEPS);
}

/** What a reference stands for: a color, or one more reference. */
function lookUp(sources: ColorSources, reference: ResourceReference): string | null {
  const { type, name, isAndroid } = reference;
  if (type === "attr") return sources.theme.attributes.get(name) ?? null;
  if (type !== "color") return null;
  if (isAndroid) return ANDROID_COLORS.get(name) ?? null;
  return sources.values.colors.get(name) ?? null;
}

/** A color can also be a file that has one for every state of a view. */
function readStateList(
  files: ProjectFiles,
  { type, name, isAndroid }: ResourceReference,
  read: ColorReader,
): CssColor | null {
  if (type !== "color" || isAndroid) return null;
  const list = readXmlFile(files, `data/files/resource/color/${name}.xml`);
  const item = list?.name === "selector" ? defaultItem(list) : null;
  const color = read(item?.attributes.get("android:color") ?? "");
  const opacity = parseNumber(item?.attributes.get("android:alpha")) ?? 1;
  return color && fade(color, opacity);
}

/** Reads a color that needs no project: a number, or one of Android's own colors. */
export function readFixedColor(value: string): CssColor | null {
  const reference = parseReference(value);
  if (!reference) return parseHexColor(value.trim());
  const isKnown = reference.isAndroid && reference.type === "color";
  return isKnown ? parseHexColor(ANDROID_COLORS.get(reference.name) ?? "") : null;
}

/** Android writes the opacity first, and CSS writes it last. */
export function parseHexColor(text: string): CssColor | null {
  const digits = /^#([0-9a-f]{3,8})$/i.exec(text)?.[1]?.toLowerCase();
  switch (digits?.length) {
    case 3:
    case 4:
      return parseHexColor(`#${digits!.replace(/./g, "$&$&")}`);
    case 6:
      return `#${digits}`;
    case 8:
      return digits!.startsWith("ff")
        ? `#${digits!.slice(2)}`
        : `#${digits!.slice(2)}${digits!.slice(0, 2)}`;
    default:
      return null;
  }
}

/** The four parts of a color that this file made, each between 0 and 255. */
function channels(color: CssColor): [number, number, number, number] {
  const part = (index: number) => Number.parseInt(color.slice(index, index + 2) || "ff", 16);
  return [part(1), part(3), part(5), part(7)];
}

function fromChannels(parts: readonly number[]): CssColor {
  const hex = parts.map((part) => clamp(Math.round(part), 0, 255).toString(16).padStart(2, "0"));
  return `#${hex.slice(0, 3).join("")}${hex[3] === "ff" ? "" : hex[3]}`;
}

/** Makes a color more transparent. */
export function fade(color: CssColor, opacity: number): CssColor {
  const [red, green, blue, alpha] = channels(color);
  return fromChannels([red, green, blue, alpha * clamp(opacity, 0, 1, 1)]);
}

/** Whether nothing of the color can be seen. */
export function isInvisible(color: CssColor): boolean {
  return color.length === 9 && color.endsWith("00");
}

/** The color in the middle of two others. */
export function mix(first: CssColor, second: CssColor): CssColor {
  const other = channels(second);
  return fromChannels(channels(first).map((part, index) => (part + other[index]!) / 2));
}

/** Whether dark text is easier to read on this color than white text. */
export function isLight(color: CssColor): boolean {
  const [red, green, blue] = channels(color);
  return red * 0.299 + green * 0.587 + blue * 0.114 > 160;
}

const ANDROID_COLORS: ReadonlyMap<string, string> = new Map([
  ["background_dark", "#000000"],
  ["background_light", "#ffffff"],
  ["black", "#000000"],
  ["darker_gray", "#aaaaaa"],
  ["holo_blue_bright", "#00ddff"],
  ["holo_blue_dark", "#0099cc"],
  ["holo_blue_light", "#33b5e5"],
  ["holo_green_dark", "#669900"],
  ["holo_green_light", "#99cc00"],
  ["holo_orange_dark", "#ff8800"],
  ["holo_orange_light", "#ffbb33"],
  ["holo_purple", "#aa66cc"],
  ["holo_red_dark", "#cc0000"],
  ["holo_red_light", "#ff4444"],
  ["primary_text_dark", "#ffffff"],
  ["primary_text_light", "#000000"],
  ["secondary_text_dark", "#bebebe"],
  ["secondary_text_light", "#323232"],
  ["tab_indicator_text", "#808080"],
  ["transparent", "#00000000"],
  ["white", "#ffffff"],
  ["widget_edittext_dark", "#000000"],
]);
