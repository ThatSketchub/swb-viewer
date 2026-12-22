/** Android's own rules for texts in XML files. */

const ESCAPE = /\\(?:u([0-9a-f]{4})|([\s\S]))/gi;

/** Reads `\n`, `\t`, `\'`, `\u0041` and so on, as in the attributes of a layout. */
export function unescapeText(text: string): string {
  return text.includes("\\") ? text.replace(ESCAPE, readEscape) : text;
}

function readEscape(_whole: string, code?: string, character?: string): string {
  if (code) return String.fromCharCode(Number.parseInt(code, 16));
  switch (character) {
    case "n":
      return "\n";
    case "t":
      return "\t";
    default:
      return character ?? "";
  }
}

/**
 * Reads the content of a `<string>`. Spaces and line breaks count as one space there, unless they
 * are between double quotes.
 */
export function readStringValue(source: string): string {
  let result = "";
  let isQuoted = false;
  let isSpaceWaiting = false;
  for (const [part] of source.matchAll(/\\(?:u[0-9a-f]{4}|[\s\S])|"|\s+|[^\\"\s]+|\\/gi)) {
    if (part === '"') {
      isQuoted = !isQuoted;
    } else if (!isQuoted && /^\s/.test(part)) {
      isSpaceWaiting = result !== "";
    } else {
      result += (isSpaceWaiting ? " " : "") + unescapeText(part);
      isSpaceWaiting = false;
    }
  }
  return result;
}
