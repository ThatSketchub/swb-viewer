/** Reads the small XML files of a project: colors, texts, drawables and vector pictures. */
import type { ProjectFiles } from "../../types";

/** An element of an XML file, with what is inside it. */
export interface XmlElement {
  name: string;
  /** By name with the prefix, for example `android:width`. */
  attributes: ReadonlyMap<string, string>;
  /** The elements and the texts inside, in their order. */
  content: (XmlElement | string)[];
}

/** Far more than any resource file needs. A larger file is not worth the wait. */
const MAX_LENGTH = 2_000_000;
const MAX_DEPTH = 64;
const MAX_ELEMENTS = 20_000;

const NAME = /[^\s/>="'<]+/y;
const ATTRIBUTE = /\s+([^\s/>="'<]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/y;
const TAG_END = /\s*(\/?)>/y;

/**
 * Returns `null` for a text that is not XML, that is damaged, or that is far too large. A document
 * type is refused, because it could define entities that grow without end.
 */
export function parseXml(text: string): XmlElement | null {
  if (text.length > MAX_LENGTH) return null;
  const document: XmlElement = { name: "", attributes: new Map(), content: [] };
  const open = [document];
  let position = 0;
  let count = 0;

  for (let start = text.indexOf("<"); start >= 0; start = text.indexOf("<", position)) {
    const parent = open[open.length - 1]!;
    if (start > position) parent.content.push(decodeEntities(text.slice(position, start)));

    if (text.startsWith("<![CDATA[", start)) {
      const end = text.indexOf("]]>", start);
      if (end < 0) return null;
      parent.content.push(text.slice(start + "<![CDATA[".length, end));
      position = end + 3;
    } else if (text.startsWith("<!--", start) || text.startsWith("<?", start)) {
      const mark = text[start + 1] === "?" ? "?>" : "-->";
      const end = text.indexOf(mark, start);
      if (end < 0) return null;
      position = end + mark.length;
    } else if (text.startsWith("</", start)) {
      const end = text.indexOf(">", start);
      if (end < 0 || open.length === 1 || text.slice(start + 2, end).trim() !== parent.name) {
        return null;
      }
      open.pop();
      position = end + 1;
    } else {
      const tag = readTag(text, start + 1);
      if (!tag || ++count > MAX_ELEMENTS) return null;
      parent.content.push(tag.element);
      if (!tag.isClosed && open.push(tag.element) > MAX_DEPTH) return null;
      position = tag.end;
    }
  }
  return open.length === 1 ? (childElements(document)[0] ?? null) : null;
}

/** Reads an XML file of the project, or returns `null` when it is missing or damaged. */
export function readXmlFile(files: ProjectFiles, path: string): XmlElement | null {
  if ((files.size(path) ?? Infinity) > MAX_LENGTH) return null;
  try {
    return parseXml(files.text(path));
  } catch {
    return null;
  }
}

/** The elements directly inside another one, without the texts. */
export function childElements(element: XmlElement): XmlElement[] {
  return element.content.filter((part) => typeof part !== "string");
}

/** The text of an element, with the texts of the elements inside it. */
export function textOf(element: XmlElement): string {
  return element.content.map((part) => (typeof part === "string" ? part : textOf(part))).join("");
}

function readTag(text: string, start: number) {
  const name = matchAt(NAME, text, start);
  // Also refuses `<!DOCTYPE`.
  if (!name || name[0].startsWith("!")) return null;
  const { attributes, end } = readAttributes(text, start + name[0].length);
  const close = matchAt(TAG_END, text, end);
  if (!close) return null;
  const element: XmlElement = { name: name[0], attributes, content: [] };
  return { element, isClosed: close[1] === "/", end: end + close[0].length };
}

/** Reads `name="value"` pairs that each have a space in front, up to the first other thing. */
export function readAttributes(
  text: string,
  start: number,
): { attributes: Map<string, string>; end: number } {
  const attributes = new Map<string, string>();
  let end = start;
  for (let match = matchAt(ATTRIBUTE, text, end); match; match = matchAt(ATTRIBUTE, text, end)) {
    const [whole, name, doubleQuoted, singleQuoted] = match;
    if (name && !attributes.has(name)) {
      attributes.set(name, decodeEntities(doubleQuoted ?? singleQuoted ?? ""));
    }
    end += whole.length;
  }
  return { attributes, end };
}

function matchAt(pattern: RegExp, text: string, position: number): RegExpExecArray | null {
  pattern.lastIndex = position;
  return pattern.exec(text);
}

const ENTITIES: ReadonlyMap<string, string> = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
]);

/** Knows the five entities of XML and characters by number, and leaves any other text alone. */
function decodeEntities(text: string): string {
  if (!text.includes("&")) return text;
  return text.replace(
    /&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]{2,4}));/gi,
    (whole, decimal?: string, hexadecimal?: string, name?: string) => {
      if (name) return ENTITIES.get(name) ?? whole;
      const code = decimal ? Number.parseInt(decimal, 10) : Number.parseInt(hexadecimal!, 16);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    },
  );
}
