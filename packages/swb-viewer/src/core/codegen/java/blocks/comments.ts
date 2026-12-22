/** Comments that stand where a block has no code. */
import { isMarkCharacter } from "../../marks";

/** A comment in a form that also works in the middle of an expression. */
export function commentToJava(text: string): string {
  let safe = "";
  let previous = "";
  for (const character of text) {
    // The text can come from a project, and must not end the comment too early.
    if (previous === "*" && character === "/") safe += " ";
    safe += character;
    if (!isMarkCharacter(character)) previous = character;
  }
  return `/* ${safe} */`;
}
