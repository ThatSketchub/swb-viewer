/**
 * Authors can type extra XML attributes for a view. Sketchware Pro then leaves out the attributes
 * that it would have written itself, so it has to know which ones are there.
 */

/** The attributes that an author typed for a view. */
export interface TypedAttributes {
  /** The names without their prefix, for example `layout_width`. */
  names: ReadonlySet<string>;
  /** The full names listed in `tools:replace`, for example `android:text`. They are not written. */
  replaced: ReadonlySet<string>;
}

interface Attribute {
  prefix: string;
  name: string;
  value: string;
}

/** When the text is not valid XML, Sketchware Pro goes on as if nothing had been typed. */
const NOTHING: TypedAttributes = { names: new Set(), replaced: new Set() };

/** Finds the names in the text that the author typed. */
export function readTypedAttributes(text: string): TypedAttributes {
  if (text.trim() === "") return NOTHING;
  const attributes = parseAttributes(text);
  if (!attributes) return NOTHING;

  const replaced = attributes
    .filter(({ prefix, name }) => prefix === "tools" && name === "replace")
    .flatMap(({ value }) => value.split(","))
    .map((name) => name.trim());
  return { names: new Set(attributes.map(({ name }) => name)), replaced: new Set(replaced) };
}

/**
 * Whether the text contains an attribute whose name starts with `name`. This only searches the
 * text, so it also finds `backgroundTint` when it looks for `background`.
 */
export function mentionsAttribute(text: string, name: string): boolean {
  return new RegExp(`(?:android|app) *: *${name}`).test(text);
}

const NAME = /[A-Za-z_:\u00C0-\uFFFF][-\w:.\u00B7-\uFFFF]*/y;
const ENTITY = /&(?:lt|gt|amp|apos|quot|#\d{1,7}|#x[\da-fA-F]{1,6});/y;

/** Reads the attributes of a start tag up to its end. The result is `null` when one is damaged. */
function parseAttributes(text: string): Attribute[] | null {
  const attributes: Attribute[] = [];
  const prefixes = new Set(["android", "app", "tools", "xml"]);
  let at = 0;

  const skipSpace = () => {
    while (text.charCodeAt(at) <= 0x20) at++;
  };

  for (;;) {
    skipSpace();
    if (at >= text.length || text[at] === ">") break;
    if (text[at] === "/") {
      at++;
      skipSpace();
      if (at < text.length && text[at] !== ">") return null;
      break;
    }

    NAME.lastIndex = at;
    const fullName = NAME.exec(text)?.[0];
    if (!fullName) return null;
    at += fullName.length;

    skipSpace();
    if (text[at] !== "=") return null;
    at++;
    skipSpace();

    const quote = text[at];
    if (quote !== '"' && quote !== "'") return null;
    const end = text.indexOf(quote, at + 1);
    if (end < 0) return null;
    const value = text.slice(at + 1, end);
    if (!isAttributeValue(value)) return null;
    at = end + 1;

    const colon = fullName.indexOf(":");
    if (colon === 0) return null;
    const prefix = fullName.slice(0, Math.max(colon, 0));
    const name = fullName.slice(colon + 1);
    if (prefix === "xmlns") prefixes.add(name);
    else attributes.push({ prefix, name, value });
  }

  const isKnown = ({ prefix }: Attribute) => prefix === "" || prefixes.has(prefix);
  return attributes.every(isKnown) ? attributes : null;
}

function isAttributeValue(value: string): boolean {
  if (value.includes("<")) return false;
  for (let at = value.indexOf("&"); at >= 0; at = value.indexOf("&", at + 1)) {
    ENTITY.lastIndex = at;
    if (!ENTITY.test(value)) return false;
  }
  return true;
}
