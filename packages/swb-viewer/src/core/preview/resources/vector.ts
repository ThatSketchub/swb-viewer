/** Turns Android's vector pictures into SVG. */
import type { CssColor } from "../types";
import { fade, readFixedColor, type ColorReader } from "./colors";
import { vectorSize } from "./images";
import { clamp, parseNumber } from "./numbers";
import { childElements, parseXml, type XmlElement } from "./xml";

interface SvgWriter {
  color: ColorReader;
  /** The color that replaces all others, when the picture has one. */
  tint: CssColor | null;
  /** Gradients and clip paths, which the shapes refer to by number. */
  definitions: string[];
}

/** A color that the project does not have. Most pictures of this kind are black. */
const UNKNOWN_COLOR = "#000000";

/**
 * Returns `null` when the text is no vector drawable. The result holds nothing but numbers, colors
 * and checked path data, so that it can be shown without a risk.
 */
export function vectorDrawableToSvg(
  xml: string,
  resolveColor: ColorReader = readFixedColor,
): string | null {
  const vector = parseXml(xml);
  const size = vectorSize(vector);
  if (!vector || !size) return null;

  const viewportWidth = readNumber(vector, "viewportWidth") || size.width;
  const viewportHeight = readNumber(vector, "viewportHeight") || size.height;
  const writer: SvgWriter = { color: checked(resolveColor), tint: null, definitions: [] };
  writer.tint = readColor(vector, "tint", writer);

  const content = writeElements(vector, writer);
  const definitions = writer.definitions.join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" ` +
    `viewBox="0 0 ${viewportWidth} ${viewportHeight}" preserveAspectRatio="none">` +
    (definitions && `<defs>${definitions}</defs>`) +
    `<g fill="none"${opacityAttribute("opacity", readNumber(vector, "alpha", 1))}>${content}</g></svg>`
  );
}

/** Makes sure that no other text than a color can get into the picture. */
function checked(resolveColor: ColorReader): ColorReader {
  return (value) => {
    const color = resolveColor(value);
    return color !== null && /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/.test(color) ? color : null;
  };
}

function writeElements(parent: XmlElement, writer: SvgWriter): string {
  let result = "";
  let openClips = 0;
  for (const element of childElements(parent)) {
    if (element.name === "path") {
      result += writePath(element, writer);
    } else if (element.name === "group") {
      result += `<g${transformOf(element)}>${writeElements(element, writer)}</g>`;
    } else if (element.name === "clip-path") {
      // It cuts everything that comes after it in the same group.
      const data = readPathData(element);
      if (data === null) continue;
      const id = define(writer, (name) => `<clipPath id="${name}"><path d="${data}"/></clipPath>`);
      result += `<g clip-path="url(#${id})">`;
      openClips++;
    }
  }
  return result + "</g>".repeat(openClips);
}

function define(writer: SvgWriter, write: (id: string) => string): string {
  const id = `d${writer.definitions.length}`;
  writer.definitions.push(write(id));
  return id;
}

function transformOf(group: XmlElement): string {
  const pivotX = readNumber(group, "pivotX");
  const pivotY = readNumber(group, "pivotY");
  const x = readNumber(group, "translateX") + pivotX;
  const y = readNumber(group, "translateY") + pivotY;
  const rotation = readNumber(group, "rotation");
  const scaleX = readNumber(group, "scaleX", 1);
  const scaleY = readNumber(group, "scaleY", 1);

  const steps = [
    x || y ? `translate(${x} ${y})` : "",
    rotation ? `rotate(${rotation})` : "",
    scaleX !== 1 || scaleY !== 1 ? `scale(${scaleX} ${scaleY})` : "",
    pivotX || pivotY ? `translate(${-pivotX} ${-pivotY})` : "",
  ].filter(Boolean);
  return steps.length > 0 ? ` transform="${steps.join(" ")}"` : "";
}

function writePath(path: XmlElement, writer: SvgWriter): string {
  const data = readPathData(path);
  if (data === null) return "";
  const fill = paintAttributes("fill", path, writer);
  const strokeWidth = readNumber(path, "strokeWidth");
  const stroke = strokeWidth > 0 ? paintAttributes("stroke", path, writer) : "";
  if (!fill && !stroke) return "";

  const rule = path.attributes.get("android:fillType") === "evenOdd" ? ' fill-rule="evenodd"' : "";
  const line = stroke && ` stroke-width="${strokeWidth}"${lineStyle(path)}`;
  return `<path d="${data}"${fill}${rule}${stroke}${line}/>`;
}

function lineStyle(path: XmlElement): string {
  const cap = path.attributes.get("android:strokeLineCap");
  const join = path.attributes.get("android:strokeLineJoin");
  return (
    (cap === "round" || cap === "square" ? ` stroke-linecap="${cap}"` : "") +
    (join === "round" || join === "bevel" ? ` stroke-linejoin="${join}"` : "")
  );
}

function paintAttributes(kind: "fill" | "stroke", path: XmlElement, writer: SvgWriter): string {
  const opacity = readNumber(path, `${kind}Alpha`, 1);
  const gradient = findGradient(path, `android:${kind}Color`);
  if (gradient) {
    const id = defineGradient(gradient, writer);
    return id === null
      ? ""
      : ` ${kind}="url(#${id})"${opacityAttribute(`${kind}-opacity`, opacity)}`;
  }
  const color = readColor(path, `${kind}Color`, writer);
  return color === null ? "" : colorAttributes(kind, color, opacity);
}

/** A gradient stands in an element of its own, because an attribute has no room for it. */
function findGradient(path: XmlElement, attribute: string): XmlElement | null {
  const holder = childElements(path).find(
    (element) => element.name === "aapt:attr" && element.attributes.get("name") === attribute,
  );
  const content = holder && childElements(holder)[0];
  return content?.name === "gradient" ? content : null;
}

function defineGradient(gradient: XmlElement, writer: SvgWriter): string | null {
  const stops = readStops(gradient, writer);
  if (stops === "") return null;
  const spread = gradient.attributes.get("android:tileMode");
  const mode = spread === "repeat" ? "repeat" : spread === "mirror" ? "reflect" : "pad";
  const common = `gradientUnits="userSpaceOnUse" spreadMethod="${mode}"`;
  const at = (name: string) => readNumber(gradient, name);

  // SVG has no gradient that goes round in a circle, so that kind is shown as a radial one.
  if ((gradient.attributes.get("android:type") ?? "linear") === "linear") {
    const line = `x1="${at("startX")}" y1="${at("startY")}" x2="${at("endX")}" y2="${at("endY")}"`;
    return define(
      writer,
      (id) => `<linearGradient id="${id}" ${common} ${line}>${stops}</linearGradient>`,
    );
  }
  const circle = `cx="${at("centerX")}" cy="${at("centerY")}" r="${at("gradientRadius") || 1}"`;
  return define(
    writer,
    (id) => `<radialGradient id="${id}" ${common} ${circle}>${stops}</radialGradient>`,
  );
}

function readStops(gradient: XmlElement, writer: SvgWriter): string {
  const items = childElements(gradient)
    .filter((element) => element.name === "item")
    .map((item) => [readNumber(item, "offset"), readColor(item, "color", writer)] as const);
  const ends = (["startColor", "centerColor", "endColor"] as const).map(
    (name, index) => [index / 2, readColor(gradient, name, writer)] as const,
  );
  return (items.length > 0 ? items : ends)
    .map(([offset, color]) =>
      color === null
        ? ""
        : `<stop offset="${clamp(offset, 0, 1)}"${colorAttributes("stop-color", color, 1)}/>`,
    )
    .join("");
}

/** `null` when the element has no such attribute, which means that nothing is painted. */
function readColor(element: XmlElement, name: string, writer: SvgWriter): CssColor | null {
  const value = element.attributes.get(`android:${name}`);
  if (value === undefined) return null;
  const color = writer.color(value) ?? UNKNOWN_COLOR;
  return writer.tint === null ? color : fade(writer.tint, opacityOf(color));
}

function opacityOf(color: CssColor): number {
  return color.length > 7 ? Number.parseInt(color.slice(7), 16) / 255 : 1;
}

function colorAttributes(name: string, color: CssColor, opacity: number): string {
  const opacityName = name === "stop-color" ? "stop-opacity" : `${name}-opacity`;
  const total = opacityOf(color) * clamp(opacity, 0, 1, 1);
  return ` ${name}="${color.slice(0, 7)}"${opacityAttribute(opacityName, total)}`;
}

function opacityAttribute(name: string, opacity: number): string {
  const value = clamp(opacity, 0, 1, 1);
  return value === 1 ? "" : ` ${name}="${Number(value.toFixed(3))}"`;
}

function readNumber(element: XmlElement, name: string, fallback = 0): number {
  return parseNumber(element.attributes.get(`android:${name}`)) ?? fallback;
}

const MAX_PATH_LENGTH = 200_000;

/** `null` when there is anything in the path data that does not belong there. */
function readPathData(path: XmlElement): string | null {
  const data = path.attributes.get("android:pathData")?.trim() ?? "";
  if (data === "" || data.length > MAX_PATH_LENGTH) return null;
  if (!/^[MmLlHhVvCcSsQqTtAaZz0-9eE.,+\-\s]+$/.test(data)) return null;
  // Android starts at 0,0 when the data does not say where. SVG would show nothing.
  return /^[Mm]/.test(data) ? data : `M0 0${data}`;
}
