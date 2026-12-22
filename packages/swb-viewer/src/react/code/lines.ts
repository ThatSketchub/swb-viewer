/** Cuts a text into lines and groups of lines, for a view that only draws what can be seen. */
import type { CodeToken } from "./highlight";

export interface CodeChunk {
  /** The number of the first line, starting at 1. */
  firstLine: number;
  lineCount: number;
  /** Where the chunk is in the text. The line break after it is not part of it. */
  start: number;
  end: number;
}

const LINES_PER_CHUNK = 60;

export function cutIntoChunks(code: string): CodeChunk[] {
  const chunks: CodeChunk[] = [];
  let start = 0;
  let firstLine = 1;
  while (start <= code.length) {
    let end = start - 1;
    let lineCount = 0;
    while (lineCount < LINES_PER_CHUNK && end < code.length) {
      const next = code.indexOf("\n", end + 1);
      end = next < 0 ? code.length : next;
      lineCount++;
    }
    chunks.push({ firstLine, lineCount, start, end });
    start = end + 1;
    firstLine += lineCount;
  }
  return chunks;
}

/** The line that a position is on, starting at 1. */
export function lineAt(code: string, position: number): number {
  let line = 1;
  let at = code.indexOf("\n");
  while (at >= 0 && at < position) {
    line++;
    at = code.indexOf("\n", at + 1);
  }
  return line;
}

export interface CodePiece {
  text: string;
  kind: CodeToken["kind"] | null;
  isSelected: boolean;
}

/** Splits a part of the text where the color changes and where the selection begins and ends. */
export function piecesOf(
  code: string,
  tokens: readonly CodeToken[],
  start: number,
  end: number,
  selection: { start: number; end: number } | null,
): CodePiece[] {
  const pieces: CodePiece[] = [];
  const add = (from: number, to: number, kind: CodePiece["kind"]) => {
    if (to <= from) return;
    const cuts = selection
      ? [selection.start, selection.end].filter((cut) => cut > from && cut < to)
      : [];
    let at = from;
    for (const cut of [...cuts, to]) {
      const isSelected = selection !== null && at >= selection.start && at < selection.end;
      pieces.push({ text: code.slice(at, cut), kind, isSelected });
      at = cut;
    }
  };

  let at = start;
  for (let index = firstTokenAfter(tokens, start); index < tokens.length; index++) {
    const token = tokens[index]!;
    if (token.start >= end) break;
    add(at, Math.max(at, token.start), null);
    add(Math.max(at, token.start), Math.min(token.end, end), token.kind);
    at = Math.max(at, Math.min(token.end, end));
  }
  add(at, end, null);
  return pieces;
}

/** The first token that ends after a position. The tokens are in the order of the text. */
function firstTokenAfter(tokens: readonly CodeToken[], position: number): number {
  let low = 0;
  let high = tokens.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (tokens[middle]!.end > position) high = middle;
    else low = middle + 1;
  }
  return low;
}
