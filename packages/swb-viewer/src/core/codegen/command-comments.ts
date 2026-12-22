/**
 * The commands with which an author changes the finished code of the app. In the code of a block, such
 * a command is a comment between two lines that only Sketchware Pro knows.
 */
import { parseJson } from "../parse/json";

/** One change in one generated file. */
export interface CodeCommand {
  /** The name of the file to change, for example `main.xml`. */
  fileName: string;
  /** `insert`, `add`, `replace`, `find-replace`, `find-replace-first` or `find-replace-all`. */
  action: string;
  /** The text to look for. */
  reference: string;
  /** How many lines below that text the change happens. */
  distance: number;
  /** How many lines above and below that place belong to the change. */
  before: number;
  after: number;
  /** What to put into the file. */
  text: string;
}

/** The first and the last line of a command for an XML file. */
export const XML_COMMAND = {
  start: "/*AXAVajPNTpbJjsz-NGVTp08YDzfI-04kA7ZsuCl4GHqTQQiuWL45sV6Vf4gwK",
  end: "Ui5_PNTJb21WO6OuGwQ3psk3su1LIvyXo_OAol-kVQBC5jtN_DcPLaRCJ0yXp*/",
};
/** The same for a command that changes the Java code. */
export const JAVA_COMMAND = {
  start: "/*-JX4UA2y_f1OckjjvxWI.bQwRei-sLEsBmds7ArsRfi0xSFEP3Php97kjdMCs5ed",
  end: "BpWI8U4flOpx8Ke66QTlZYBA_NEusQ7BN-D0wvZs7ArsRfi0.EP3Php97kjdMCs*/",
};

/** The settings of a command and everything below them. */
export interface CommandComment {
  settings: Omit<CodeCommand, "fileName" | "text">;
  rest: string;
}

const SETTING_COUNT = 5;

/**
 * Reads the lines between the first and the last line of a command. Each setting has a line of its
 * own with a `>` in front of the value. The result is `null` when one is missing or damaged.
 */
export function readCommandComment(lines: readonly string[]): CommandComment | null {
  const values = lines.slice(0, SETTING_COUNT).map((line) => line.slice(line.indexOf(">") + 1));
  const [list = "", distance = "", after = "", before = "", action] = values;
  const reference = firstTextIn(list);
  if (reference === undefined || action === undefined) return null;
  if (![distance, after, before].every((value) => /^[+-]?\d{1,9}$/.test(value))) return null;
  return {
    settings: {
      action,
      reference,
      distance: Number(distance),
      before: Number(before),
      after: Number(after),
    },
    rest: lines.slice(SETTING_COUNT).join("\n"),
  };
}

/** The text in `["text"]`. It can also stand there without quotes, when a block returns it. */
function firstTextIn(list: string): string | undefined {
  const withoutQuotes = /^\s*\[([^\s"'[\]{},:;=#/\\]+)\]\s*$/.exec(list)?.[1];
  if (withoutQuotes !== undefined) return withoutQuotes;
  const texts = parseJson(list.replaceAll("\t", "\\t").replaceAll("\r", "\\r"));
  const first: unknown = Array.isArray(texts) ? texts[0] : undefined;
  return typeof first === "string" ? first : undefined;
}
