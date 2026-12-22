/** Layouts that the author wrote by hand. They take the place of the generated ones in the app. */
import type { SwbProject } from "../../types";
import { readAuthorSource } from "../author-files";
import type { CodeSpan, GeneratedFile } from "../types";

/** The layout of the author with this file name, or `undefined` when there is none. */
export function readAuthorLayout(
  project: SwbProject,
  layoutName: string,
): GeneratedFile | undefined {
  const text = readAuthorSource(project, `data/files/resource/layout/${layoutName}`);
  if (text === undefined) return undefined;
  return {
    path: `app/src/main/res/layout/${layoutName}`,
    language: "xml",
    text,
    spans: findViews(text),
  };
}

/** Parts of an XML file that are no elements, with what ends them. */
const OTHER_PARTS = [
  ["<!--", "-->"],
  ["<![CDATA[", "]]>"],
  ["<?", "?>"],
  ["<!", ">"],
] as const;

interface OpenElement {
  name: string;
  span: CodeSpan | null;
}

/** Where the elements with an `android:id` are. A file that is not valid XML has no such places. */
function findViews(xml: string): CodeSpan[] {
  const spans: CodeSpan[] = [];
  const open: OpenElement[] = [];

  for (let start = xml.indexOf("<"); start !== -1; start = xml.indexOf("<", start)) {
    const other = OTHER_PARTS.find(([opening]) => xml.startsWith(opening, start));
    if (other) {
      const [opening, closing] = other;
      const end = xml.indexOf(closing, start + opening.length);
      if (end === -1) return [];
      start = end + closing.length;
      continue;
    }

    const tag = readTag(xml, start);
    if (!tag) return [];
    start = tag.end;

    if (tag.isClosing) {
      const element = open.pop();
      if (element?.name !== tag.name) return [];
      if (element.span) element.span.end = tag.end;
      continue;
    }
    const span: CodeSpan | null =
      tag.viewId === "" ? null : { kind: "view", id: tag.viewId, start: tag.start, end: tag.end };
    if (span) spans.push(span);
    if (!tag.isEmpty) open.push({ name: tag.name, span });
  }
  return open.length === 0 ? spans : [];
}

interface Tag {
  name: string;
  /** For `</name>`. */
  isClosing: boolean;
  /** For `<name />`, which has no closing tag. */
  isEmpty: boolean;
  /** The name in `android:id`, or an empty string. */
  viewId: string;
  start: number;
  end: number;
}

/** Reads the tag that starts at `start`, or gives `null` when it has no end. */
function readTag(xml: string, start: number): Tag | null {
  const quoteOrEnd = /["'>]/g;
  let viewId = "";
  let at = start + 1;
  for (;;) {
    quoteOrEnd.lastIndex = at;
    const found = quoteOrEnd.exec(xml);
    if (!found) return null;
    if (found[0] === ">") {
      const isClosing = xml[start + 1] === "/";
      const nameStart = start + (isClosing ? 2 : 1);
      const end = found.index + 1;
      return {
        name: xml.slice(nameStart, end).split(/[\s/>]/, 1)[0] ?? "",
        isClosing,
        isEmpty: !isClosing && xml[found.index - 1] === "/",
        viewId,
        start,
        end,
      };
    }
    const valueEnd = xml.indexOf(found[0], found.index + 1);
    if (valueEnd === -1) return null;
    if (attributeName(xml.slice(at, found.index)) === "android:id") {
      viewId = xml.slice(found.index + 1, valueEnd).replace(/^@\+?(?:\w+:)?id\//, "");
    }
    at = valueEnd + 1;
  }
}

/** The name in front of `=`, which is the last word in the text before a value. */
function attributeName(before: string): string {
  const [name = ""] = before.split("=", 1);
  return name.trim().split(/\s+/).at(-1) ?? "";
}
