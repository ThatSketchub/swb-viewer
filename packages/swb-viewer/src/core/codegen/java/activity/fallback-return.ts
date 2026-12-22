/** Finds out whether a script can end without returning a value. */
import { withoutMarks } from "../../marks";

/** What can happen after a statement. Neither of the two does after a `return`. */
interface Ending {
  /** The statement behind it runs. */
  goesOn: boolean;
  /** A `break` leaves the `switch` around it. */
  breaks: boolean;
}

const RETURNS: Ending = { goesOn: false, breaks: false };
const BREAKS: Ending = { goesOn: false, breaks: true };
const GOES_ON: Ending = { goesOn: true, breaks: false };

/** Sketchware Pro leaves a script alone when one of its statements starts in another way. */
const KNOWN_STARTS: ReadonlySet<string> = new Set(["return", "break", "if", "switch", "{"]);

/** Deeper code does not come from blocks. Without a limit it could fill up the call stack. */
const MAX_DEPTH = 100;

/**
 * Sketchware Pro only looks at scripts that are made of `return`, `break`, `if`, `switch` and blocks.
 * It leaves every other script alone, also one with a mistake in it. So does this function.
 */
export function canEndWithoutReturn(script: string): boolean {
  const tokens = readTokens(withoutMarks(script));
  const ending = tokens && endingOf(tokens);
  return ending !== null && (ending.goesOn || ending.breaks);
}

/**
 * Words, signs and texts. The result is `null` when a text or comment has no end. A `//` in the last
 * line is one of those, because it would swallow the bracket behind the script.
 */
function readTokens(code: string): string[] | null {
  const tokens: string[] = [];
  let at = 0;
  while (at < code.length) {
    const letter = code[at]!;
    if (letter <= " ") {
      at++;
    } else if (code.startsWith("//", at)) {
      const lineEnd = code.indexOf("\n", at);
      if (lineEnd < 0) return null;
      at = lineEnd;
    } else if (code.startsWith("/*", at)) {
      const end = code.indexOf("*/", at + 2);
      if (end < 0) return null;
      at = end + 2;
    } else if (letter === '"' || letter === "'") {
      const end = endOfText(code, at);
      if (end < 0) return null;
      tokens.push(code.slice(at, end));
      at = end;
    } else {
      let end = at + 1;
      if (isWordCharacter(letter)) while (isWordCharacter(code[end] ?? "")) end++;
      tokens.push(code.slice(at, end));
      at = end;
    }
  }
  return tokens;
}

function endOfText(code: string, start: number): number {
  for (let at = start + 1; at < code.length && code[at] !== "\n"; at++) {
    if (code[at] === "\\") at++;
    else if (code[at] === code[start]) return at + 1;
  }
  return -1;
}

function isWordCharacter(letter: string): boolean {
  return /[\w$\u0080-\uFFFF]/.test(letter);
}

/** Reads all statements once. `null` when they cannot be told apart, or when one is not known. */
function endingOf(tokens: readonly string[]): Ending | null {
  let at = 0;
  let isDamaged = false;

  const giveUp = () => {
    isDamaged = true;
    at = tokens.length;
  };
  const accept = (token: string) => {
    if (tokens[at] !== token) return false;
    at++;
    return true;
  };
  const expect = (token: string) => {
    if (!accept(token)) giveUp();
  };

  /** Goes on to the first `end` that is not inside brackets, and steps over it. */
  const skipTo = (end: string) => {
    let depth = 0;
    while (at < tokens.length) {
      const token = tokens[at++]!;
      if (depth === 0 && token === end) return;
      if ("([{".includes(token)) depth++;
      else if (")]}".includes(token) && --depth < 0) break;
    }
    giveUp();
  };
  const skipParentheses = () => {
    expect("(");
    if (!isDamaged) skipTo(")");
  };

  /** Reads statements up to one of `ends`. What stands behind a `return` or `break` never runs. */
  const readStatements = (depth: number, ...ends: string[]): Ending => {
    let ending = GOES_ON;
    while (at < tokens.length && !ends.includes(tokens[at]!)) {
      const next = readStatement(depth + 1);
      if (ending.goesOn) ending = { ...next, breaks: ending.breaks || next.breaks };
    }
    return ending;
  };

  const readBlock = (depth: number): Ending => {
    expect("{");
    const ending = readStatements(depth, "}");
    expect("}");
    return ending;
  };

  const readIf = (depth: number): Ending => {
    skipParentheses();
    const body = readStatement(depth + 1);
    const otherwise = accept("else") ? readStatement(depth + 1) : GOES_ON;
    return {
      goesOn: body.goesOn || otherwise.goesOn,
      breaks: body.breaks || otherwise.breaks,
    };
  };

  /** A `switch` only returns when it has a `default` and every branch returns by itself. */
  const readSwitch = (depth: number): Ending => {
    skipParentheses();
    expect("{");
    let hasDefault = false;
    let returns = true;
    let isLastEmpty = false;
    while (at < tokens.length && tokens[at] !== "}") {
      if (tokens[at] === "default") hasDefault = true;
      else if (tokens[at] !== "case") giveUp();
      skipTo(":");
      const start = at;
      const { goesOn, breaks } = readStatements(depth, "case", "default", "}");
      // A branch without statements shares the ones of the next branch.
      isLastEmpty = at === start;
      if (!isLastEmpty && (goesOn || breaks)) returns = false;
    }
    expect("}");
    return hasDefault && returns && !isLastEmpty ? RETURNS : GOES_ON;
  };

  const readTry = (depth: number) => {
    if (tokens[at] === "(") skipParentheses();
    readBlock(depth);
    while (tokens[at] === "catch" || tokens[at] === "finally") {
      if (tokens[at++] === "catch") skipParentheses();
      readBlock(depth);
    }
  };

  const readStatement = (depth: number): Ending => {
    if (depth > MAX_DEPTH) giveUp();
    switch (tokens[at]) {
      case "{":
        return readBlock(depth);
      case "return":
        skipTo(";");
        return RETURNS;
      case "break":
        skipTo(";");
        return BREAKS;
      case "if":
        at++;
        return readIf(depth);
      case "switch":
        at++;
        return readSwitch(depth);
      case "try":
        at++;
        readTry(depth);
        return GOES_ON;
      case "for":
      case "while":
      case "synchronized":
        at++;
        skipParentheses();
        readStatement(depth + 1);
        return GOES_ON;
      case "do":
        at++;
        readStatement(depth + 1);
        expect("while");
        skipTo(";");
        return GOES_ON;
      default:
        skipTo(";");
        return GOES_ON;
    }
  };

  let ending = GOES_ON;
  while (at < tokens.length) {
    if (!KNOWN_STARTS.has(tokens[at]!)) return null;
    const next = readStatement(0);
    if (ending.goesOn) ending = next;
  }
  return isDamaged ? null : ending;
}
