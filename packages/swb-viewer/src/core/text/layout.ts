/** Breaks a text into lines and gives every line its place, in the way that Android does it. */
import { isRightToLeft } from "./direction";
import { balanceLines, fillLines, longestStart, type LineRoom } from "./line-breaks";
import type { TextMeasurer, TextStyle } from "./measure";

/** How high a font is above and below the baseline, as parts of the text size. */
export interface FontMetrics {
  ascent: number;
  descent: number;
  /** The first line and the last line get this much space above and below the baseline. */
  top: number;
  bottom: number;
}

/** The font of Android. */
export const ROBOTO: FontMetrics = {
  ascent: 0.927734,
  descent: 0.244141,
  top: 1.056152,
  bottom: 0.270996,
};

/** What to break into lines, and in how much room. */
export interface TextLayoutOptions {
  text: string;
  style: TextStyle;
  measurer: TextMeasurer;
  /** `Infinity` when the text can be as wide as it wants. */
  maxWidth: number;
  /** Lines after this many are left out. */
  maxLines?: number;
  /** Ends a text that does not fit with `…`. */
  hasEllipsis?: boolean;
  /** Extra space above the first and below the last line, as in a `TextView`. True by default. */
  hasFontPadding?: boolean;
  /** Extra space between the letters, in dp. */
  letterSpacing?: number;
  /** Makes the lines equally long, as a `TextView` does. Else each line gets all that fits. */
  isBalanced?: boolean;
}

/** A line with its place. */
export interface TextLine {
  text: string;
  /** Whether the paragraph of the line runs from right to left. */
  isRightToLeft: boolean;
  width: number;
  /** The distance from the top of the whole text. */
  baseline: number;
}

/** The lines of a text and their size together. */
export interface TextLayout {
  lines: TextLine[];
  /** The width of the longest line. */
  width: number;
  height: number;
}

/** A screen never shows more than this. It keeps a harmful project from stopping the browser. */
const MAX_CHARACTERS = 20_000;
const MAX_LINES = 1_000;
const ELLIPSIS = "…";

/** Breaks a text into lines that fit. */
export function layoutText(options: TextLayoutOptions): TextLayout {
  const { style, measurer, letterSpacing = 0, hasFontPadding = true } = options;
  const maxLines = Math.max(1, Math.min(options.maxLines ?? MAX_LINES, MAX_LINES));
  const maxWidth = Math.max(0, options.maxWidth);
  const source = options.text.slice(0, MAX_CHARACTERS);
  const widthOf = (text: string) =>
    text === "" ? 0 : measurer.advance(text, style) + letterSpacing * Array.from(text).length;
  const room: LineRoom = { maxWidth, widthOf };

  const texts: Pick<TextLine, "text" | "isRightToLeft">[] = [];
  let isCut = source.length < options.text.length;
  for (const paragraph of source.split(/\r\n|\r|\n/)) {
    if (texts.length >= maxLines) {
      isCut = true;
      break;
    }
    const isParagraphRightToLeft = isRightToLeft(paragraph);
    // One line more than there is room for shows that the text goes on.
    const mostLines = maxLines - texts.length + 1;
    for (const text of breakParagraph(paragraph, options, room, mostLines)) {
      if (texts.length >= maxLines) isCut = true;
      else texts.push({ text, isRightToLeft: isParagraphRightToLeft });
    }
  }

  const last = texts.at(-1);
  if (options.hasEllipsis && isCut && last) last.text = withEllipsis(last.text, room);

  const { size } = style;
  const lineHeight = (ROBOTO.ascent + ROBOTO.descent) * size;
  const firstBaseline = (hasFontPadding ? ROBOTO.top : ROBOTO.ascent) * size;
  const below = (hasFontPadding ? ROBOTO.bottom : ROBOTO.descent) * size;
  const lines = texts.map((line, index) => ({
    ...line,
    width: widthOf(line.text),
    baseline: firstBaseline + index * lineHeight,
  }));
  return {
    lines,
    width: lines.reduce((widest, line) => Math.max(widest, line.width), 0),
    height: firstBaseline + Math.max(0, lines.length - 1) * lineHeight + below,
  };
}

/** The lines of a text between two line breaks. */
function breakParagraph(
  paragraph: string,
  options: TextLayoutOptions,
  room: LineRoom,
  mostLines: number,
): string[] {
  const { size } = options.style;
  const { maxWidth, widthOf } = room;
  if (maxWidth === Infinity || widthOf(paragraph) <= maxWidth) return [paragraph.trimEnd()];
  // Without room for a letter, there is nothing to choose.
  const isBalanced = options.isBalanced && maxWidth > size;
  return isBalanced ? balanceLines(paragraph, room, size) : fillLines(paragraph, room, mostLines);
}

function withEllipsis(line: string, { maxWidth, widthOf }: LineRoom): string {
  if (widthOf(line + ELLIPSIS) <= maxWidth) return line + ELLIPSIS;
  const room = maxWidth - widthOf(ELLIPSIS);
  if (room <= 0) return ELLIPSIS;
  return longestStart(line, { maxWidth: room, widthOf }).trimEnd() + ELLIPSIS;
}
