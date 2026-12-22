/** Blocks whose code is a template: the ones that Sketchware Pro added, and the author's own. */
import { extraBlock } from "../../../tables/blocks";
import type { SwbProject } from "../../../types";
import { formatTemplate, type FormatProblem } from "../string-format";
import type { BlockContext } from "./block-code";
import { commentToJava } from "./comments";

const TEMPLATES_BY_PROJECT = new WeakMap<SwbProject, ReadonlyMap<string, string>>();

/** Fills the values and the blocks inside into the template of a block. */
export function templateToJava(values: readonly string[], context: BlockContext): string {
  const { block, scope, inside, insideElse } = context;
  const template = templateOf(block.opCode, scope.project);
  if (template === undefined) return missingCodeToJava(values, context);

  const result = formatTemplate(template, [
    ...values,
    // Sketchware Pro leaves a space where a block could have others inside.
    block.subStack1 >= 0 ? inside : " ",
    block.subStack2 >= 0 ? insideElse : " ",
  ]);
  if (result.isComplete) return result.text;
  const reason = explain(result.problem, values.length);
  return commentToJava(`The code of this block could not be put together: ${reason}`);
}

/** The code with places for values, or `undefined` when nobody knows it. */
export function templateOf(opCode: string, project: SwbProject): string | undefined {
  return extraBlock(opCode)?.code ?? authorTemplates(project).get(opCode);
}

/** The code of the blocks that the author made, by opCode. */
function authorTemplates(project: SwbProject): ReadonlyMap<string, string> {
  const known = TEMPLATES_BY_PROJECT.get(project);
  if (known) return known;

  const templates = new Map<string, string>();
  for (const { name, spec, code } of project.customBlocks) {
    // Neither a text nor any code means that the author's phone did not have the block either.
    if ((spec === "" && code === "") || templates.has(name)) continue;
    templates.set(name, code);
  }
  TEMPLATES_BY_PROJECT.set(project, templates);
  return templates;
}

/** Shows everything that is known about a block without code. */
function missingCodeToJava(
  values: readonly string[],
  { block, inside, insideElse }: BlockContext,
): string {
  const given = values.filter((value) => value !== "");
  const noun = given.length === 1 ? "value" : "values";
  const listed = given.length > 0 ? ` with the ${noun} ${given.join(", ")}` : "";
  const comment = commentToJava(`No code found for the block "${block.opCode}"${listed}.`);
  const blocksInside = [inside, insideElse].filter((code) => code !== "");
  return [comment, ...blocksInside.map((code) => `{\n${code}\n}`)].join(" ");
}

function explain(problem: FormatProblem, valueCount: number): string {
  switch (problem.kind) {
    case "missingValue": {
      const values = valueCount === 1 ? "1 value" : `${valueCount} values`;
      return `it has ${values}, but its code asks for ${problem.needed}.`;
    }
    case "unknownPlace":
      return `its code contains "${problem.place}". Use "%s" for a value and "%%" for a percent sign.`;
    case "tooLong":
      return "it is too long.";
  }
}
