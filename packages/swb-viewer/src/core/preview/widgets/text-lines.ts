/** Lays out the text of a widget and turns its lines into shapes. */
import { isRightToLeft } from "../../text/direction";
import { layoutText, type TextLine } from "../../text/layout";
import { splitLetters } from "../../text/letters";
import type { TextMeasurer } from "../../text/measure";
import { PIXELS_PER_DP } from "../resources/numbers";
import type { Shape } from "../types";
import { offsetIn, type Area, type Side } from "./box";
import type { TextLook } from "./text-look";

type TextShape = Extract<Shape, { kind: "text" }>;

/** A text with a place for each of its lines. */
export interface PlacedText {
  lines: TextLine[];
  /** The width of the longest line. */
  width: number;
  height: number;
}

const ELLIPSIS = "…";

/** Nobody can read more than this on one line. It keeps the search for the end of a line short. */
const LONGEST_LINE = 500;

/** The same sum can come out a little smaller the second time. */
const TOLERANCE = 0.01;

/** Where a line stands in its text, which decides how much room it gets. */
interface LinePlace {
  isFirst: boolean;
  isLast: boolean;
}

/** From the baseline to the upper and to the lower edge of a line, in whole pixels. */
interface LineHeights {
  above: number;
  below: number;
}

/**
 * How high a line is. Letters that the font does not have come from another font, and that one can
 * make the line higher. Android rounds every height to a whole pixel, some up and some to the next.
 */
function heightsOfLine(text: string, look: TextLook, place: LinePlace): LineHeights {
  const { style, font, hasFontPadding, lineSpacing } = look;
  const pixels = style.size * PIXELS_PER_DP;
  const { ascent, descent, top, bottom } = font.metrics;
  const other = metricsOfOtherLetters(text);

  if (hasFontPadding && place.isFirst && place.isLast && isPlainText(text)) {
    const highest = (...heights: number[]) => Math.ceil(Math.max(...heights) * pixels);
    return {
      above: highest(top, ascent, other?.ascent ?? 0),
      below: highest(bottom, descent, other?.descent ?? 0),
    };
  }

  const nearest = (...heights: number[]) => Math.max(...heights.map((h) => Math.round(h * pixels)));
  const heights = {
    above: nearest(ascent, other?.ascent ?? 0),
    below: nearest(descent, other?.descent ?? 0),
  };
  const lineHeight = heights.above + heights.below;
  if (hasFontPadding && place.isFirst) {
    heights.above = Math.max(heights.above, Math.ceil(top * pixels));
  }
  if (hasFontPadding && place.isLast) {
    heights.below = Math.max(heights.below, Math.ceil(bottom * pixels));
  }
  if (!place.isLast) {
    const more = lineHeight * (lineSpacing.factor - 1) + lineSpacing.extra * PIXELS_PER_DP;
    heights.below += Math.max(-lineHeight, Math.round(more));
  }
  return heights;
}

/** Signs that show as an emoji come from the emoji font, which is as high as Roboto. */
const LETTERS_OF_NOTO_CJK = /[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef](?!\ufe0f)/;
const LETTERS_OF_NOTO =
  /[\u0590-\u109f\u1780-\u17ff\ufb1d-\ufdff\ufe70-\ufefe]|(?!\p{Emoji_Presentation})[\u2190-\u2bff](?!\ufe0f)/u;

/** The heights of the font that Android takes for letters that Roboto does not have. */
function metricsOfOtherLetters(text: string): { ascent: number; descent: number } | null {
  if (LETTERS_OF_NOTO_CJK.test(text)) return { ascent: 1.16, descent: 0.32 };
  return LETTERS_OF_NOTO.test(text) ? { ascent: 1.0688, descent: 0.293 } : null;
}

/** Android has a shorter way for a line without emoji and without letters that turn the direction. */
function isPlainText(text: string): boolean {
  return !/[\u0590-\u08ff\u200e\u200f\u202a-\u202e\u2066-\u2069\ud800-\udfff\ufb1d-\ufdff\ufe70-\ufefe]/.test(
    text,
  );
}

/** The width of the text when no line is broken, in whole pixels. */
export function naturalWidth(look: TextLook, measurer: TextMeasurer): number {
  const { width } = layOut({ ...look, wraps: false, hasEllipsis: false }, measurer, Infinity);
  return roundUpToPixels(width);
}

function roundUpToPixels(size: number): number {
  return Math.ceil(size * PIXELS_PER_DP - TOLERANCE) / PIXELS_PER_DP;
}

/** Breaks or cuts the text so that it fits into `room`. */
export function layOut(look: TextLook, measurer: TextMeasurer, room: number): PlacedText {
  const texts = look.wraps ? wrapLines(look, measurer, room) : cutLines(look, measurer, room);
  let bottom = 0;
  const lines = texts.map((line, index) => {
    const place = { isFirst: index === 0, isLast: index === texts.length - 1 };
    const { above, below } = heightsOfLine(line.text, look, place);
    const baseline = bottom + above;
    bottom = baseline + below;
    return {
      ...line,
      width: widthOf(line.text, look, measurer),
      baseline: baseline / PIXELS_PER_DP,
    };
  });
  return {
    lines,
    width: Math.max(0, ...lines.map(({ width }) => width)),
    height: bottom / PIXELS_PER_DP,
  };
}

type LineText = Pick<TextLine, "text" | "isRightToLeft">;

/** The lines of a text that never goes on in the next line. What is too long is cut off. */
function cutLines(look: TextLook, measurer: TextMeasurer, room: number): LineText[] {
  const { text, maxLines } = look;
  const lines = maxLines === 1 ? [text.replace(/[\r\n]+/g, " ")] : text.split(/\r\n|\r|\n/);
  return lines.slice(0, maxLines).map((line) => ({
    text: cutLine(line, look, measurer, room),
    isRightToLeft: isRightToLeft(line),
  }));
}

function wrapLines(look: TextLook, measurer: TextMeasurer, room: number): LineText[] {
  const { text, style, letterSpacing, maxLines, isBalanced } = look;
  const { lines } = layoutText({
    text,
    style,
    measurer,
    maxWidth: room + TOLERANCE,
    maxLines: maxLines + 1,
    letterSpacing,
    isBalanced,
  });
  if (lines.length <= maxLines) return lines;

  const visible: LineText[] = lines.slice(0, maxLines);
  const last = visible.at(-1);
  if (look.hasEllipsis && last) {
    // Android puts the rest of the paragraph on the last line, and cuts it in the middle of a word.
    const before = visible.slice(0, -1).map((line) => line.text);
    const after = textAfter(before, text);
    const rest = after.split(/[\r\n]/, 1)[0] ?? "";
    // The app does not count an empty line at the very end as more text.
    const isLastParagraph = /^(?:\r\n|\r|\n)?$/.test(after.slice(rest.length));
    last.text = isLastParagraph
      ? cutLine(rest, look, measurer, room)
      : cutLine(rest + ELLIPSIS, look, measurer, room).replace(/…+$/, ELLIPSIS);
  }
  return visible;
}

/** What follows after the first lines of a text. Each line ends with spaces or with a line break. */
function textAfter(lines: readonly string[], text: string): string {
  let rest = text;
  for (const line of lines) {
    const end = Math.max(0, rest.indexOf(line)) + line.length;
    rest = rest.slice(end).replace(/^[^\S\r\n]*(?:\r\n|\r|\n)?/, "");
  }
  return rest;
}

/** Keeps as many letters as fit, with `…` behind them when the text has an ellipsis. */
function cutLine(line: string, look: TextLook, measurer: TextMeasurer, room: number): string {
  const start = line.slice(0, LONGEST_LINE);
  if (widthOf(start, look, measurer) <= room + TOLERANCE) return start;

  const ending = look.hasEllipsis ? ELLIPSIS : "";
  const letters = splitLetters(start);
  const firstLetters = (count: number) => letters.slice(0, count).join("").trimEnd() + ending;
  let fits = 0;
  let tooMany = letters.length + 1;
  while (tooMany - fits > 1) {
    const middle = (fits + tooMany) >> 1;
    if (widthOf(firstLetters(middle), look, measurer) <= room) fits = middle;
    else tooMany = middle;
  }
  return firstLetters(fits);
}

function widthOf(text: string, { style, letterSpacing }: TextLook, measurer: TextMeasurer): number {
  if (text === "") return 0;
  const letters = letterSpacing === 0 ? 0 : Array.from(text).length;
  return measurer.advance(text, style) + letterSpacing * letters;
}

/** How high the text wants to be, with the empty lines that the author asked for. */
export function heightOf(layout: PlacedText, look: TextLook): number {
  const { above, below } = heightsOfLine("", look, { isFirst: false, isLast: false });
  const missingLines = Math.max(0, look.minLines - layout.lines.length);
  return layout.height + (missingLines * (above + below)) / PIXELS_PER_DP;
}

/** The top of the text in an area. A text that is too high starts at the top. */
export function topOf(layout: PlacedText, look: TextLook, area: Area): number {
  const offset = offsetIn(area.height, layout.height, look.placement.vertical);
  // Android only moves a text by whole pixels.
  return area.y + Math.floor(offset * PIXELS_PER_DP + TOLERANCE) / PIXELS_PER_DP;
}

/** `viewHeight` is the height of the whole view, when the area does not reach its lower edge. */
export function drawLines(
  layout: PlacedText,
  look: TextLook,
  area: Area,
  viewHeight = area.y + area.height,
): Shape[] {
  const { style, color, font, letterSpacing, placement } = look;
  const top = topOf(layout, look, area) - heightAbove(layout, look, area);
  const visible = visibleBaselines(area, style.size, viewHeight);
  return layout.lines
    .map((line) => ({ ...line, y: top + line.baseline }))
    .filter(({ text, y }) => text !== "" && y >= visible.first && y <= visible.last)
    .map(({ text, y, width, isRightToLeft }) => ({
      kind: "text",
      text,
      ...edgeOf(area, placement.horizontal, isRightToLeft),
      y,
      width,
      ...(isRightToLeft && { isRightToLeft }),
      size: style.size,
      color,
      ...(style.weight !== 400 && { weight: style.weight }),
      ...(style.italic && { italic: true }),
      ...(font.name && { font: font.name }),
      ...(font.isMonospace && { isMonospace: true }),
      ...(letterSpacing !== 0 && { letterSpacing }),
    }));
}

/**
 * How much of a text that is too high lies above the area. Android keeps the end of a text in sight
 * when it stands at the bottom, and the cursor when somebody can type in the view.
 */
function heightAbove(layout: PlacedText, look: TextLook, area: Area): number {
  const showsEnd =
    look.placement.vertical === "end" || (look.isEditable && layout.lines.length === 1);
  return showsEnd ? Math.max(0, layout.height - area.height) : 0;
}

/** A text that nothing pulls to a side starts where its reader starts to read. */
function edgeOf(area: Area, side: Side, isRightToLeft: boolean): Pick<TextShape, "x" | "align"> {
  if (side === "center") return { x: area.x + area.width / 2, align: "center" };
  const isAtRight = side === "end" || (side === "start" && isRightToLeft);
  return isAtRight ? { x: area.x + area.width, align: "right" } : { x: area.x };
}

const CAPITAL_HEIGHT = 0.71;

/**
 * The app cuts off a text at the padding, and the picture only at the edge of the view. So a line
 * that reaches into the padding is drawn when the app would show at least half of it.
 */
function visibleBaselines(area: Area, size: number, viewHeight: number) {
  const bottom = area.y + area.height;
  const hasRoomBelow = viewHeight > bottom + TOLERANCE;
  const capital = CAPITAL_HEIGHT * size;
  return {
    first: area.y + capital / 2,
    last: bottom + (hasRoomBelow ? capital / 2 : capital) + TOLERANCE,
  };
}
