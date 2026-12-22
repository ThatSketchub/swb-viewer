/** Changes generated code in the way that the author's commands say. */
import type { CodeCommand } from "./command-comments";
import { positionsOf } from "./find-text";
import { MAX_LENGTH } from "./limits";
import { withLineFeeds } from "./marks";
import { applyEdits, type TextEdit } from "./text-edits";
import type { GeneratedFile, GeneratedText } from "./types";

/** How many places in a file a command can change. */
const MAX_EDITS = 100_000;
/** How many letters a pattern can have. */
const MAX_PATTERN = 500;
/** How many letters the commands for a file may look at, all together. */
const MAX_WORK = 300_000_000;
/** An edit or a span takes about as long as this many letters. */
const WORK_PER_PART = 50;

/**
 * Runs all commands for a file. Like Sketchware Pro, this leaves the file as it was when one of
 * them cannot work.
 */
export function runCommands(file: GeneratedFile, commands: readonly CodeCommand[]): GeneratedFile {
  const fileName = file.path.slice(file.path.lastIndexOf("/") + 1);
  let content: GeneratedText = { text: file.text, spans: file.spans };
  let work = 0;

  for (const command of commands) {
    if (command.fileName !== fileName) continue;
    work += workFor(content, command);
    if (work > MAX_WORK) return file;

    const edits = editsFor(content.text, command);
    if (!edits || !hasRoomFor(content.text, edits)) return file;
    if (edits.length === 0) continue;
    work += edits.length * WORK_PER_PART;
    content = applyEdits(content, edits);
    if (LINE_ACTIONS.has(command.action)) content = withoutEmptyStart(content);
  }
  return { ...file, ...content };
}

function workFor({ text, spans }: GeneratedText, { action, reference }: CodeCommand): number {
  const isPattern = action === "find-replace-first" || action === "find-replace-all";
  // At every letter of the file, a pattern can be compared up to its end. That is fast, though.
  const times = isPattern ? 1 + Math.min(reference.length, MAX_PATTERN) / 10 : 1;
  return text.length * times + reference.length + spans.length * WORK_PER_PART;
}

function hasRoomFor(text: string, edits: readonly TextEdit[]): boolean {
  if (edits.length > MAX_EDITS) return false;
  const added = edits.reduce((sum, edit) => sum + edit.text.length, 0);
  return text.length + added < MAX_LENGTH;
}

/** The changes that a command makes, or `null` when it cannot work. */
function editsFor(text: string, command: CodeCommand): TextEdit[] | null {
  // Sketchware Pro ends the lines that it generates with `\r\n`. So a reference over several lines
  // is only found when the author copied it from there. A typed one ends its lines with `\n`.
  if (/[^\r]\n/.test(command.reference)) return [];
  const reference = command.reference.replaceAll("\r", "");
  const newText = withLineFeeds(command.text);

  switch (command.action) {
    case "find-replace":
      return replaceText(text, reference, newText);
    case "find-replace-first":
      return replacePattern(text, reference, newText).slice(0, 1);
    case "find-replace-all":
      return replacePattern(text, reference, newText);
    default:
      return LINE_ACTIONS.has(command.action)
        ? changeLines(text, { ...command, reference, text: newText })
        : [];
  }
}

function replaceText(text: string, reference: string, newText: string): TextEdit[] {
  const edits: TextEdit[] = [];
  for (const start of positionsOf(reference, text)) {
    edits.push({ start, end: start + reference.length, text: newText });
    if (edits.length > MAX_EDITS) break;
  }
  return edits;
}

/**
 * Here the reference is a regular expression of Java. One from a stranger could run forever, so
 * this only takes the ones without repetitions, groups and choices.
 */
function replacePattern(text: string, reference: string, newText: string): TextEdit[] {
  if (reference.length > MAX_PATTERN) return [];
  const isPlain = /^(?:[^\\^$|?*+()[{]|\\[^A-Za-z0-9])+$/.test(reference);
  // In the new text, `$` stands for a group, and `\` says that the next character is meant as it is.
  const isPlainText = /^(?:[^\\$]|\\[^])*$/.test(newText);
  if (!isPlain || !isPlainText) return [];

  const replacement = newText.replace(/\\([^])/g, "$1");
  return Array.from(text.matchAll(new RegExp(reference, "g")), ({ 0: found, index }) => ({
    start: index,
    end: index + found.length,
    text: replacement,
  }));
}

// ---------------------------------------------------------------------------------------------
// Commands that work with whole lines

const LINE_ACTIONS: ReadonlySet<string> = new Set(["insert", "add", "replace"]);

interface Line {
  start: number;
  /** The position of the line break. */
  end: number;
}

function changeLines(text: string, command: CodeCommand): TextEdit[] | null {
  const lines = linesOf(text);
  const found = lineWith(command.reference, text, lines);
  if (found < 0) return [];

  const edits = lineEdits(lines, found + command.distance, command);
  // Sketchware Pro puts the lines together again without a line break at the end.
  return edits && [...edits, { start: lines.at(-1)!.end, end: text.length, text: "" }];
}

/** The first line that contains a text. Every line contains an empty one. */
function lineWith(wanted: string, text: string, lines: readonly Line[]): number {
  if (wanted === "") return lines.length > 0 ? 0 : -1;
  const [position] = wanted.includes("\n") ? [] : positionsOf(wanted, text);
  return position === undefined ? -1 : lines.findIndex(({ end }) => position < end);
}

/** The lines of a text without the empty ones at the end. */
function linesOf(text: string): Line[] {
  const lines: Line[] = [];
  let start = 0;
  for (const { length } of text.split("\n")) {
    lines.push({ start, end: start + length });
    start += length + 1;
  }
  const last = lines.findLastIndex((line) => line.end > line.start);
  return lines.slice(0, last + 1);
}

function lineEdits(
  lines: readonly Line[],
  place: number,
  { action, before, after, text }: CodeCommand,
): TextEdit[] | null {
  switch (action) {
    case "insert":
      return [insertLine(lines, place - before, text)];
    case "add":
      return [insertLine(lines, place + after + 1, text)];
    default:
      return replaceLines(lines, place, { before, after, text });
  }
}

/** Puts a line in front of the one at `place`, or at the end when there is no such line. */
function insertLine(lines: readonly Line[], place: number, text: string): TextEdit {
  const next = lines[Math.max(0, place)];
  if (next) return { start: next.start, end: next.start, text: `${text}\n` };
  const { end } = lines.at(-1)!;
  return { start: end, end, text: `\n${text}` };
}

/** Replaces one line and removes lines around it. How many follows Sketchware Pro exactly. */
function replaceLines(
  lines: readonly Line[],
  place: number,
  { before, after, text }: Pick<CodeCommand, "before" | "after" | "text">,
): TextEdit[] | null {
  const last = lines.length - 1;
  const target = Math.min(Math.max(0, place), last);
  const newLine = { ...lines[target]!, text };
  if (before === 0 && after === 0) return [newLine];

  /** Removes the lines from `from` up to `to`. */
  const remove = (from: number, to: number): TextEdit[] | null =>
    from > to ? null : [{ start: lines[from]!.start, end: lines[to]!.start, text: "" }];

  if (place <= 0) {
    const below = remove(1, Math.min(after + 1, last));
    return below && [newLine, ...below];
  }
  if (place >= last) {
    const above = remove(Math.max(0, last - before), last);
    return above && [...above, newLine];
  }
  const above = remove(Math.max(0, place - Math.max(0, before)), place);
  const below = remove(place + 1, Math.min(place + Math.max(0, after), last));
  return above && below && [...above, newLine, ...below];
}

function withoutEmptyStart(content: GeneratedText): GeneratedText {
  const { length } = /^\n*/.exec(content.text)![0];
  return length === 0 ? content : applyEdits(content, [{ start: 0, end: length, text: "" }]);
}
