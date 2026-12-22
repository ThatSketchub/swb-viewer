/** Reads the attributes of a view back from the XML of its layout, to show them as a list. */

export interface XmlAttribute {
  name: string;
  value: string;
}

/** `start` is the position of the `<` of the view. */
export function readAttributes(xml: string, start: number): XmlAttribute[] {
  const attributes: XmlAttribute[] = [];
  // Generated files only have double quotes, but the author can write a layout with any.
  const pattern = /\s+([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')|\s*\/?>/y;
  const open = /<[^\s/>]+/y;
  open.lastIndex = start;
  const tag = open.exec(xml);
  if (!tag) return attributes;

  pattern.lastIndex = start + tag[0].length;
  for (let match = pattern.exec(xml); match?.[1]; match = pattern.exec(xml)) {
    attributes.push({ name: match[1], value: unescapeXml(match[2] ?? match[3] ?? "") });
  }
  return attributes;
}

const ENTITIES: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };

function unescapeXml(text: string): string {
  return text.replace(/&(lt|gt|amp|quot|apos);/g, (_, name: string) => ENTITIES[name]!);
}

/** The CSS color for a value such as `#80FF0000`, or `null` for anything else. */
export function colorOf(value: string): string | null {
  const match = /^#(?:([0-9a-f]{2})?([0-9a-f]{6})|([0-9a-f])?([0-9a-f]{3}))$/i.exec(value);
  if (!match) return null;
  // Android writes the opacity first, CSS writes it last.
  const [, alpha = "", rgb, shortAlpha = "", shortRgb] = match;
  return rgb ? `#${rgb}${alpha}` : `#${shortRgb}${shortAlpha}`;
}
