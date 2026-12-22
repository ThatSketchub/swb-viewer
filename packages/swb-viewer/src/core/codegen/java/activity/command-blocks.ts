/** Runs the commands with which an author changes the Java code of an activity. */
import { runCommands } from "../../apply-commands";
import {
  JAVA_COMMAND,
  readCommandComment,
  XML_COMMAND,
  type CodeCommand,
} from "../../command-comments";
import { applyEdits } from "../../text-edits";
import type { GeneratedFile } from "../../types";

/** Removes the comments and does what they say. A damaged command switches off all of them. */
export function runCommandBlocks(file: GeneratedFile): GeneratedFile {
  const { rest, comments } = takeComments(file, JAVA_COMMAND);
  const code = takeComments(rest, XML_COMMAND).rest;

  const fileName = file.path.slice(file.path.lastIndexOf("/") + 1);
  const commands = comments.map((lines) => readCommand(lines, fileName));
  return commands.length > 0 && commands.every((command) => command !== null)
    ? runCommands(code, commands)
    : code;
}

/**
 * Cuts comments out of the code, together with everything else on their lines. `start` is in their
 * first line and `end` in their last one.
 */
function takeComments(
  file: GeneratedFile,
  { start: first, end: last }: typeof JAVA_COMMAND,
): { rest: GeneratedFile; comments: string[][] } {
  const comments: string[][] = [];
  if (!file.text.includes(first)) return { rest: file, comments };

  const edits = [];
  let open: { start: number; lines: string[] } | undefined;
  let at = 0;
  for (const line of file.text.split("\n")) {
    if (!open && line.includes(first)) open = { start: at, lines: [] };
    at += line.length + 1;
    if (!open) continue;
    if (line.includes(last)) {
      edits.push({ start: open.start, end: at, text: "" });
      comments.push(open.lines.slice(1));
      open = undefined;
    } else {
      open.lines.push(line);
    }
  }
  // Without its last line, a comment goes on to the end of the file.
  if (open) edits.push({ start: open.start, end: file.text.length, text: "" });
  return { rest: { ...file, ...applyEdits(file, edits) }, comments };
}

/** `lines` are the ones between the first and the last line. */
function readCommand(lines: readonly string[], fileName: string): CodeCommand | null {
  const comment = readCommandComment(lines);
  if (!comment) return null;
  const { settings, rest } = comment;
  // Lines of generated XML end with `\r\n`, and references are expected to do so too.
  const reference = settings.reference.replace(/\r?\n/g, "\r\n");
  return { ...settings, reference, fileName, text: rest };
}
