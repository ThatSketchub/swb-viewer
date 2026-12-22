/**
 * Reads the commands with which an author changes the generated XML. Newer projects have a list of
 * them in `data/command`. In older ones, they stand in comments in the code of blocks: of the one
 * that Sketchware Pro has for this, or of blocks that the author made.
 */
import { integer, isObject, parseJson } from "../../parse/json";
import { extraBlock } from "../../tables/blocks";
import type { ActivityLogic, Block, SwbProject } from "../../types";
import type { AppFacts } from "../facts";
import { blocksToJava, type BlockScope } from "../java/blocks";
import { createCodeMarks, withoutMarks } from "../marks";
import { readAuthorFile } from "../author-files";
import {
  JAVA_COMMAND,
  readCommandComment,
  XML_COMMAND,
  type CodeCommand,
  type CommandComment,
} from "../command-comments";
import { javaTrim } from "../java-text";
import { MAX_ADDITIONS, MAX_LENGTH } from "../limits";

/** Every command of the project for a generated XML file, in the order in which they run. */
export function readCommands(project: SwbProject, facts: AppFacts): CodeCommand[] {
  const usesList = project.settings.xml_command === "true";
  const list = usesList ? readAuthorFile(project, "data/command") : undefined;
  const commands =
    list === undefined ? commandsInBlocks(project, facts) : commandsInList(parseJson(list));
  return commands.slice(0, MAX_ADDITIONS);
}

function commandsInList(list: unknown): CodeCommand[] {
  if (!Array.isArray(list)) return [];
  return list.filter(isObject).flatMap(({ command, reference, input, ...numbers }) => {
    if (typeof command !== "string" || typeof reference !== "string") return [];
    if (typeof input !== "string") return [];
    const distance = integer(numbers.distance);
    const before = integer(numbers.before);
    const after = integer(numbers.after);
    return [createCommand({ action: command, reference, distance, before, after }, input)];
  });
}

function createCommand(settings: CommandComment["settings"], input: string): CodeCommand {
  const [firstLine = "", ...lines] = input.split("\n");
  const start = lines.findIndex((line) => line !== "");
  const end = lines.findLastIndex((line) => line !== "");
  return {
    ...settings,
    fileName: firstLine.startsWith(">") ? javaTrim(firstLine.slice(1)) : firstLine,
    text: lines.slice(Math.max(0, start), end + 1).join("\n"),
  };
}

// ---------------------------------------------------------------------------------------------
// Commands in blocks

function commandsInBlocks(project: SwbProject, facts: AppFacts): CodeCommand[] {
  const authorBlocks = commandBlocksOfAuthor(project);
  let room = MAX_LENGTH;

  const commandsInClass = ([javaName, className]: [string, string]): CodeCommand[] => {
    // A class that the author wrote has no blocks.
    const isOwnFile = project.files.has(`data/files/java/${javaName}`);
    const logic = isOwnFile ? undefined : project.logic[javaName];
    if (!logic) return [];

    const codes: string[] = [];
    for (const scriptKey of scriptKeysInOrder(logic)) {
      const script = logic.scripts[scriptKey] ?? [];
      if (room < 0 || !canHoldCommand(script, authorBlocks)) continue;
      const code = scriptToCode(script, { project, facts, className, scriptKey });
      room -= code.length;
      codes.push(code);
    }
    return commandsInCode(codes.join("\n"));
  };

  // Two names of screens can stand for the same class, for example `list` and `List`.
  const classes = new Map(
    project.activities.map(({ javaName, className }) => [javaName ?? "", className ?? ""]),
  );
  return [...classes].flatMap(commandsInClass);
}

/** The opCodes of the blocks that the author made to change an XML file. */
function commandBlocksOfAuthor({ customBlocks }: SwbProject): ReadonlySet<string> {
  const blocks = customBlocks.filter(({ code }) => code.includes(XML_COMMAND.start));
  return new Set(blocks.map(({ name }) => name));
}

/** The scripts in the order in which their code stands in the generated class. */
function scriptKeysInOrder({ events, moreBlocks }: ActivityLogic): string[] {
  const listeners = [1, 2, 4].flatMap((type) => events.filter((event) => event.eventType === type));
  const others = [{ key: "onCreate_initializeLogic" }, ...events, ...moreBlocks];
  return [...new Set([...listeners, ...others].map(({ key }) => key))];
}

/** Most scripts have no command. Their code is not needed here. */
function canHoldCommand(script: readonly Block[], authorBlocks: ReadonlySet<string>): boolean {
  return script.some(
    ({ opCode, parameters }) =>
      authorBlocks.has(opCode) ||
      extraBlock(opCode)?.code.includes(XML_COMMAND.start) ||
      parameters.some((parameter) => parameter.includes(XML_COMMAND.start)),
  );
}

/**
 * Code is generated without carriage returns. But in a command they matter: the lines of generated
 * XML end with `\r\n`, and only a reference that does the same is found there. So another character
 * takes their place on the way.
 */
const CARRIAGE_RETURN = "\r";
const STAND_IN = "\uE00D";

function scriptToCode(script: readonly Block[], scope: Omit<BlockScope, "marks">): string {
  const replace = (text: string) => text.replaceAll(CARRIAGE_RETURN, STAND_IN);
  const blocks = script.map((block) => ({ ...block, parameters: block.parameters.map(replace) }));
  const code = blocksToJava(blocks, { ...scope, marks: createCodeMarks() });
  return withoutMarks(code).replaceAll(STAND_IN, CARRIAGE_RETURN);
}

function commandsInCode(code: string): CodeCommand[] {
  const lines = withoutJavaCommands(code.split("\n"));
  const commands: CodeCommand[] = [];
  let start = -1;
  for (const [at, line] of lines.entries()) {
    if (start < 0) {
      if (line.includes(XML_COMMAND.start)) start = at;
    } else if (line.includes(XML_COMMAND.end)) {
      const command = commandInLines(lines.slice(start + 1, at));
      // One damaged command switches off all the commands of its class.
      if (!command) return [];
      commands.push(command);
      start = -1;
    }
  }
  return commands;
}

function withoutJavaCommands(lines: readonly string[]): string[] {
  let isInside = false;
  return lines.filter((line) => {
    if (line.includes(JAVA_COMMAND.start)) isInside = true;
    const isKept = !isInside;
    if (line.includes(JAVA_COMMAND.end)) isInside = false;
    return isKept;
  });
}

/** Behind the settings follow the name of the file and the new text. */
function commandInLines(lines: readonly string[]): CodeCommand | null {
  const comment = readCommandComment(lines);
  return comment && createCommand(comment.settings, comment.rest);
}
