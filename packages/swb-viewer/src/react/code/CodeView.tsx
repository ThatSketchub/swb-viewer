import { memo, useEffect, useMemo, useRef, type MouseEvent, type ReactNode } from "react";

import type { CodeLanguage } from "../../core/codegen/types";
import { markDirectionLetters } from "../../core/text/direction";
import { useIsNear } from "../ui/hooks";
import { highlight, type CodeToken } from "./highlight";
import { cutIntoChunks, lineAt, piecesOf, type CodeChunk } from "./lines";

export interface CodeRange {
  start: number;
  end: number;
}

interface CodeViewProps {
  code: string;
  language: CodeLanguage;
  /** What the code is, for screen readers. */
  label: string;
  /** Shown in another color and scrolled into view when it changes. */
  selection?: CodeRange | null;
  /** Called with the position in the text that was clicked. */
  onPick?(position: number): void;
}

/** The height of a line in pixels. The style sheet uses the same number. */
const LINE_HEIGHT = 20;

/** A part with more letters than this has very long lines, and coloring them would freeze the page. */
const MAX_COLORED_LENGTH = 100_000;

/**
 * Shows code with line numbers and colors. A generated file can have 20,000 lines, so the colors
 * are only added to the parts that come close to the visible area.
 */
export function CodeView({ code, language, label, selection = null, onPick }: CodeViewProps) {
  const root = useRef<HTMLDivElement>(null);
  const tokens = useMemo(() => highlight(code, language), [code, language]);
  const chunks = useMemo(() => cutIntoChunks(code), [code]);
  const lineCount = chunks.reduce((sum, chunk) => sum + chunk.lineCount, 0);

  useEffect(() => {
    if (root.current && selection) scrollToSelection(root.current, code, selection);
  }, [code, selection]);

  const pick = (event: MouseEvent) => {
    if (!onPick || !window.getSelection()?.isCollapsed) return;
    const position = positionAt(event.clientX, event.clientY);
    if (position !== null) onPick(position);
  };

  return (
    <div
      className="swb-code"
      ref={root}
      tabIndex={0}
      role="region"
      aria-label={label}
      onClick={pick}
      style={{ ["--swb-digits" as string]: String(lineCount).length }}
    >
      <pre className="swb-code-body">
        {chunks.map((chunk) => (
          <Chunk
            key={chunk.firstLine}
            code={code}
            chunk={chunk}
            tokens={tokens}
            selection={
              selection && selection.start < chunk.end && selection.end > chunk.start
                ? selection
                : null
            }
          />
        ))}
      </pre>
    </div>
  );
}

function scrollToSelection(view: HTMLElement, code: string, { start, end }: CodeRange): void {
  const top = (lineAt(code, start) - 1) * LINE_HEIGHT;
  const bottom = lineAt(code, Math.max(start, end - 1)) * LINE_HEIGHT;
  const isInHeight = top >= view.scrollTop && bottom <= view.scrollTop + view.clientHeight;
  if (!isInHeight) view.scrollTo({ top: Math.max(0, top - LINE_HEIGHT * 3) });

  const selected = view.querySelector("[data-selected]");
  const numbers = view.querySelector(".swb-code-numbers");
  if (!selected || !numbers) return;
  // The line numbers stay at the left edge and cover the code that is scrolled below them.
  const { left } = selected.getBoundingClientRect();
  const { right: leftEdge } = numbers.getBoundingClientRect();
  const rightEdge = view.getBoundingClientRect().left + view.clientWidth;
  if (left < leftEdge || left > rightEdge - 40) view.scrollLeft += left - leftEdge - 24;
}

interface ChunkProps {
  code: string;
  chunk: CodeChunk;
  tokens: readonly CodeToken[];
  selection: CodeRange | null;
}

const Chunk = memo(function Chunk({ code, chunk, tokens, selection }: ChunkProps) {
  const [root, isNear] = useIsNear<HTMLDivElement>("1200px 0px");
  const numbers = useMemo(
    () => Array.from({ length: chunk.lineCount }, (_, line) => chunk.firstLine + line).join("\n"),
    [chunk],
  );
  const isColored = (isNear || selection) && chunk.end - chunk.start <= MAX_COLORED_LENGTH;
  const pieces = piecesOf(code, isColored ? tokens : [], chunk.start, chunk.end, selection);

  return (
    <div
      className="swb-code-chunk"
      ref={root}
      style={{ containIntrinsicHeight: `${chunk.lineCount * LINE_HEIGHT}px` }}
    >
      <span className="swb-code-numbers" aria-hidden="true">
        {numbers}
      </span>
      <code data-start={chunk.start}>
        {pieces.map((piece, index) =>
          piece.kind === null && !piece.isSelected ? (
            withDirectionMarks(piece.text)
          ) : (
            <span
              key={index}
              data-kind={piece.kind ?? undefined}
              data-selected={piece.isSelected || undefined}
            >
              {withDirectionMarks(piece.text)}
            </span>
          ),
        )}
        {"\n"}
      </code>
    </div>
  );
});

/**
 * Shows letters that turn the reading direction. They stay in the text behind their mark, so that
 * copied code is the same as in the file, and the style sheet keeps them from turning anything.
 */
function withDirectionMarks(text: string): ReactNode {
  const marked = markDirectionLetters(text);
  if (marked === text || text.length > MAX_COLORED_LENGTH) return marked;
  const parts: ReactNode[] = [];
  let start = 0;
  for (let at = 0; at < text.length; at++) {
    const letter = text.charAt(at);
    const mark = markDirectionLetters(letter);
    if (mark === letter) continue;
    parts.push(
      text.slice(start, at),
      <span key={at} data-mark={mark}>
        {letter}
      </span>,
    );
    start = at + 1;
  }
  return [...parts, text.slice(start)];
}

/** The position in the text below a point on the screen, or `null` beside the text. */
function positionAt(x: number, y: number): number | null {
  const place = caretAt(x, y);
  if (!place) return null;
  const element = place.node instanceof Element ? place.node : place.node.parentElement;
  const block = element?.closest<HTMLElement>("code[data-start]");
  if (!block) return null;
  const before = document.createRange();
  before.selectNodeContents(block);
  before.setEnd(place.node, place.offset);
  return Number(block.dataset.start) + before.toString().length;
}

/** Browsers have two names for the same thing. */
function caretAt(x: number, y: number): { node: Node; offset: number } | null {
  if (typeof document.caretPositionFromPoint === "function") {
    const position = document.caretPositionFromPoint(x, y);
    return position && { node: position.offsetNode, offset: position.offset };
  }
  const range = document.caretRangeFromPoint?.(x, y);
  return range ? { node: range.startContainer, offset: range.startOffset } : null;
}
