/** Turns what an author typed or picked for a block into Java code. */
import { splitSpec, type SpecToken } from "../../../blocks/spec";
import { withLineFeeds } from "../../marks";
import { bindingFieldName } from "../../names";
import type { BlockScope } from "../blocks";

/** A place for a value in the text of a block. */
export interface Place {
  /** What goes into the place. `code` is a name or anything else that Java gets as it is. */
  kind: "boolean" | "number" | "text" | "code";
  /** The menu that the value comes from in lower case, for example `view`. */
  menu: string | null;
}

/** Texts that are not meant as Java texts, by the name behind `%s.` */
const PLAIN_TEXTS: ReadonlySet<string> = new Set(["inputCode", "import"]);

/** The menus whose values are views that a binding class can have. */
const VIEW_MENUS: ReadonlySet<string> = new Set([
  "adview",
  "badgeview",
  "bottomnavigation",
  "button",
  "cardview",
  "checkbox",
  "codeview",
  "datepicker",
  "edittext",
  "gridview",
  "imageview",
  "layout",
  "listview",
  "lottie",
  "otpview",
  "patternview",
  "progressbar",
  "ratingbar",
  "recyclerview",
  "seekbar",
  "signinbutton",
  "spinner",
  "swiperefreshlayout",
  "switch",
  "tablayout",
  "textinputlayout",
  "textview",
  "videoview",
  "view",
  "viewpager",
  "webview",
  "youtubeview",
]);

/** The places in the text of a block, in their order. */
export function placesOf(spec: string): Place[] {
  return splitSpec(spec)
    .filter((token) => token.kind === "field")
    .map(toPlace);
}

function toPlace({ type, name }: SpecToken & { kind: "field" }): Place {
  if (type === "b") return { kind: "boolean", menu: null };
  if (type === "d") return { kind: "number", menu: null };
  if (type === "s") {
    const isPlain = name.toLowerCase() === "inputonly" || PLAIN_TEXTS.has(name);
    return { kind: isPlain ? "code" : "text", menu: null };
  }
  return { kind: kindOfMenu(name), menu: /^\w*/.exec(name)![0].toLowerCase() };
}

/** Authors can use the name of a Java type as a menu, for example `%m.String`. */
function kindOfMenu(name: string): Place["kind"] {
  switch (name) {
    case "boolean":
      return "boolean";
    case "double":
      return "number";
    case "String":
      return "text";
    default:
      return "code";
  }
}

/** The Java code for a typed value. Empty places have a value too, except for menus. */
export function typedValueToJava(
  value: string,
  place: Place | undefined,
  scope: BlockScope,
): string {
  switch (place?.kind) {
    case "boolean":
      return value || "true";
    case "number":
      return numberToJava(value);
    case "text":
      return textToJava(value);
    default:
      return place?.menu ? menuValueToJava(value, place.menu, scope) : value;
  }
}

const DECIMAL_NUMBER = /^[+-]?(?:\d+\.\d*|\.\d+)(?:[eE][+-]?\d+)?[dDfF]?$/;

/** Decimal numbers end with `d`. Anything that is not a number stays as it is. */
function numberToJava(value: string): string {
  if (value === "") return "0";
  return DECIMAL_NUMBER.test(value.trim()) ? `${value}d` : value;
}

/** The author can write `\n` and `\t`. Any other backslash is meant as the character itself. */
function textToJava(value: string): string {
  const escaped = withLineFeeds(value).replace(/\\[nt]|["\\\n]/g, (found) => {
    if (found.length > 1) return found;
    return found === "\n" ? "\\n" : `\\${found}`;
  });
  return `"${escaped}"`;
}

/** Turns the name of a view or a color into the code that reaches it. */
export function menuValueToJava(value: string, menu: string, scope: BlockScope): string {
  if (menu === "color") return colorToJava(value, scope);
  const needsBinding =
    scope.facts.usesViewBinding && VIEW_MENUS.has(menu) && !value.startsWith("binding.");
  return needsBinding && value !== "" ? `binding.${bindingFieldName(value)}` : value;
}

function colorToJava(value: string, { className }: BlockScope): string {
  if (value.startsWith("R.color.")) return `getResources().getColor(${value})`;

  // Projects from older versions have the call itself as the value.
  const oldCall = /^getMaterialColor\((.*)\)$/s.exec(value);
  const attribute = value.startsWith("R.attr.") ? value : oldCall?.[1];
  if (attribute === undefined) return value;
  const context = className.endsWith("FragmentActivity") ? "getContext()" : `${className}.this`;
  return `SketchwareUtil.getMaterialColor(${context}, ${attribute})`;
}
