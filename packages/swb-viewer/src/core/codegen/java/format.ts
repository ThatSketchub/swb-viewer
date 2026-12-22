import { withLineFeeds } from "../marks";

/** Brackets that are never closed would otherwise add a tab to every line after them. */
const MOST_TABS = 100;

/**
 * What decides about the layout of code: braces, and the start of a comment or a text, because
 * braces in there do not count. A letter behind a backslash has no meaning, also behind a mark.
 */
const PIECE = /\/\/|\/\*|["'{}]|\\[\uFDD0\uFDD1\uFDE0-\uFDEF]*./g;

/** Parts of the code that can go on over several lines, by their start. */
const ENDS = {
  "/*": /\*\//g,
  '"': /"|\\[\uFDD0\uFDD1\uFDE0-\uFDEF]*./g,
  "'": /'|\\[\uFDD0\uFDD1\uFDE0-\uFDEF]*./g,
} as const;

/** What the lines above decide about a line. */
interface LineStart {
  /** How many braces are open. */
  depth: number;
  /** The comment or text that the line starts in, or `null` when it starts with code. */
  inside: keyof typeof ENDS | null;
}

/**
 * Indents generated Java code with tabs, by counting braces. Everything else stays as it is, because
 * the code can hold statements that the author wrote and laid out.
 *
 * Marks do not take part in the formatting. At the start of a line they move behind the tabs, so
 * that a marked statement does not begin with its indentation.
 *
 * The result is `null` when it would have more letters than `longest`.
 */
export function formatJava(source: string, longest: number): string | null {
  const code = withLineFeeds(source);
  let room = longest - code.length;
  let start: LineStart = { depth: 0, inside: null };
  const lines: string[] = [];

  for (const line of code.split("\n")) {
    if (start.inside) {
      lines.push(line);
    } else {
      const [margin] = /^[ \t\uFDD0\uFDD1\uFDE0-\uFDEF]*/.exec(line)!;
      const content = line.slice(margin.length);
      const tabs = tabsBefore(content, start.depth);
      room -= tabs;
      lines.push("\t".repeat(tabs) + margin.replace(/[ \t]+/g, "") + content);
    }
    if (room < 0) return null;
    start = startOfNextLine(line, start);
  }
  return lines.join("\n");
}

/** A closing brace stands below the line that it belongs to. An empty line stays empty. */
function tabsBefore(content: string, depth: number): number {
  if (content === "") return 0;
  return Math.min(content.startsWith("}") ? Math.max(0, depth - 1) : depth, MOST_TABS);
}

function startOfNextLine(line: string, { depth, inside }: LineStart): LineStart {
  let at = 0;
  for (;;) {
    const pattern = inside ? ENDS[inside] : PIECE;
    pattern.lastIndex = at;
    const piece = pattern.exec(line)?.[0];
    // The rest of the line is a comment, or it has nothing that matters.
    if (piece === undefined || piece === "//") return { depth, inside };
    at = pattern.lastIndex;

    if (piece.startsWith("\\")) continue;
    if (inside) inside = null;
    else if (piece === "{") depth++;
    else if (piece === "}") depth = Math.max(0, depth - 1);
    else inside = piece as keyof typeof ENDS;
  }
}
