/** A tree of XML elements, and how Sketchware Pro prints one. */
import { MAX_LENGTH } from "../limits";
import { withLineFeeds, type CodeMarks } from "../marks";

/** A name and its value, or attributes that the author typed and that are printed as they are. */
export type XmlAttribute = readonly [name: string, value: string] | string;

/** An element with everything in it. */
export interface XmlElement {
  name: string;
  attributes: XmlAttribute[];
  children: XmlElement[];
  /** The text inside an element that has no children. */
  text?: string;
  /** Keeps the attributes on the line of the tag. A single attribute is always there. */
  isInline?: boolean;
  /** The id of the view that the element shows. Its XML gets a mark with this id. */
  viewId?: string;
}

/** The same settings for an element whose attributes all stay on the line of the tag. */
export const INLINE = { isInline: true } as const;

/** Makes an element. Without `children` and `text` its tag closes itself. */
export function xmlElement(
  name: string,
  attributes: XmlAttribute[] = [],
  children: XmlElement[] = [],
  options: Pick<XmlElement, "text" | "isInline" | "viewId"> = {},
): XmlElement {
  return { name, attributes, children, ...options };
}

interface Printer {
  marks: CodeMarks | undefined;
  /** How many letters may still follow. */
  room: number;
}

/**
 * Prints an element with everything in it. The values are not escaped here, because Sketchware Pro
 * only escapes the texts of a view.
 *
 * Sketchware Pro ends its lines with a carriage return and a line feed. Here it is a line feed only,
 * as in the rest of the generated code.
 */
export function printXml(element: XmlElement, marks?: CodeMarks): string {
  const printer: Printer = { marks, room: MAX_LENGTH };
  const xml = withLineFeeds(printElement(element, 0, printer));
  return printer.room < 0 ? `${xml}<!-- This file is too long to show all of it. -->\n` : xml;
}

/** Whether a text of this length still has room. After the first one without, nothing has. */
function takeRoom(printer: Printer, length: number): boolean {
  if (printer.room >= 0) printer.room -= length;
  return printer.room >= 0;
}

function printElement(element: XmlElement, level: number, printer: Printer): string {
  const { name, children, text = "", viewId } = element;
  const indentation = "\t".repeat(level);
  if (!takeRoom(printer, 2 * (level + name.length) + text.length)) return "";

  let xml = `<${name}${printAttributes(element, level, printer)}`;
  if (children.length > 0) {
    const inside = children.map((child) => printElement(child, level + 1, printer)).join("");
    xml += `>\n${inside}${indentation}</${name}>`;
  } else {
    xml += text ? `>${text}</${name}>` : " />";
  }

  if (printer.marks && viewId !== undefined) xml = printer.marks.view(viewId, xml);
  return `${indentation}${xml}\n`;
}

function printAttributes(
  { attributes, isInline }: XmlElement,
  level: number,
  printer: Printer,
): string {
  const isOneLine = isInline || attributes.length <= 1;
  const separator = isOneLine ? " " : `\n${"\t".repeat(level + 1)}`;

  let printed = "";
  for (const attribute of attributes) {
    const isTyped = typeof attribute === "string";
    // In a typed text, every letter could be a line break, which the separator then replaces.
    const length = isTyped
      ? attribute.length * separator.length
      : attribute[0].length + attribute[1].length;
    if (!takeRoom(printer, separator.length + length)) break;

    printed += separator;
    if (!isTyped) printed += `${attribute[0]}="${attribute[1]}"`;
    else printed += isOneLine ? attribute : attribute.replaceAll("\n", separator);
  }
  return printed;
}

/**
 * The class name of a tag without its package. Like Sketchware Pro, this only cuts off a package
 * with two parts or more: `foo.Bar` stays as it is.
 */
export function simpleTagName(tag: string): string {
  const firstDot = tag.indexOf(".");
  const lastDot = tag.lastIndexOf(".");
  if (firstDot === lastDot) return tag;
  let packageStart = firstDot;
  while (/\w/.test(tag.charAt(packageStart - 1))) packageStart--;
  return tag.slice(0, packageStart) + tag.slice(lastDot + 1);
}
