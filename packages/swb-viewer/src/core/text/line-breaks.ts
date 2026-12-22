/** Chooses where the lines of a paragraph end, in the two ways that Android has for it. */
import { splitLetters } from "./letters";

/** The room for a line, and how much of it a text takes. */
export interface LineRoom {
  maxWidth: number;
  widthOf(text: string): number;
}

/** Scripts whose letters stand alone: a line can end after each of them. */
const LONE_LETTER = "\\u2E80-\\u9FFF\\uAC00-\\uD7AF\\uF900-\\uFAFF\\uFF00-\\uFFEF";
/** No line starts with one of these, even when a space is in front of it. */
const ENDING = "[!?)\\]}]";
/** A word with the space after it, or one letter that stands alone, with the sign of an emoji. */
const PIECES = new RegExp(
  `[${LONE_LETTER}]\\ufe0f?\\s*|[^\\s${LONE_LETTER}]*\\s*(?:${ENDING}[^\\s${LONE_LETTER}]*\\s*)*`,
  "gu",
);

/** The parts of a paragraph between two places where a line can end. */
function piecesOf(paragraph: string): string[] {
  return Array.from(paragraph.matchAll(PIECES), ([piece]) => piece)
    .filter((piece) => piece !== "")
    .flatMap((piece) => (piece.includes("://") ? piecesOfLink(piece) : [piece]));
}

/** A link can go on in the next line before its slashes, dots and hyphens. */
function piecesOfLink(link: string): string[] {
  return link.match(/[^/.-]+|[/.-]+[^/.-]*/g) ?? [link];
}

/** Puts as many words on a line as fit. A word that is too long for a line is broken up. */
export function fillLines(paragraph: string, room: LineRoom, maxLines: number): string[] {
  const { maxWidth, widthOf } = room;
  const lines: string[] = [];
  let line = "";
  for (const piece of piecesOf(paragraph)) {
    if (widthOf((line + piece).trimEnd()) <= maxWidth) {
      line += piece;
      continue;
    }
    if (line !== "") {
      lines.push(line.trimEnd());
      if (lines.length >= maxLines) return lines;
    }
    line = piece;
    while (widthOf(line.trimEnd()) > maxWidth) {
      const start = longestStart(line, room);
      if (start.length >= line.length) break;
      lines.push(start);
      if (lines.length >= maxLines) return lines;
      line = line.slice(start.length);
    }
  }
  lines.push(line.trimEnd());
  return lines;
}

/** No line has more letters than this. It keeps the search for the end of a line short. */
const LONGEST_LINE = 1_000;

/** The longest start of the text that fits, with at least one letter. */
export function longestStart(text: string, { maxWidth, widthOf }: LineRoom): string {
  const letters = splitLetters(text.slice(0, LONGEST_LINE));
  let fits = 1;
  let tooMany = letters.length + 1;
  while (tooMany - fits > 1) {
    const middle = (fits + tooMany) >> 1;
    if (widthOf(letters.slice(0, middle).join("")) <= maxWidth) fits = middle;
    else tooMany = middle;
  }
  return letters.slice(0, fits).join("");
}

/** A place where a line can end. The widths count from the start of the paragraph. */
interface BreakPlace {
  /** The position in the paragraph where the next line would start. */
  position: number;
  /** Up to the last letter of the line that ends here. */
  widthBefore: number;
  /** Up to the first letter of the line that starts here. */
  widthAfter: number;
  /** What it costs to end a line here. */
  cost: number;
}

/** Far more than any free room can cost: a word is only broken up when it has to be. */
const COST_INSIDE_WORD = 1e10;
/** How many times more a break costs that leaves only the last line behind it. */
const LAST_BREAK_FACTOR = 4;
/** Sums of the same widths can differ this much. */
const TOLERANCE = 1e-6;

/**
 * Makes the lines equally long. The best breaks are those with the smallest sum of squares of the
 * free room at the end of the lines, where the last line and its room do not count. Every line
 * costs something too, so that there are no more lines than needed.
 */
export function balanceLines(paragraph: string, room: LineRoom, textSize: number): string[] {
  const { maxWidth } = room;
  const places = breakPlaces(paragraph, room);
  const costOfLine = textSize * maxWidth;
  /** For every place: the cost of the best lines up to there, and where the last of them starts. */
  const best = [{ cost: 0, start: 0 }];
  let firstStart = 0;

  for (let end = 1; end < places.length; end++) {
    const place = places[end]!;
    const isLast = end === places.length - 1;
    let choice = { cost: Infinity, start: end - 1 };
    for (let start = firstStart; start < end; start++) {
      const from = places[start]!;
      const free = maxWidth - (place.widthBefore - from.widthAfter);
      if (free < -TOLERANCE && start < end - 1) {
        // The lines that start here are too long already, and they only get longer.
        firstStart = start + 1;
        continue;
      }
      const costOfRoom = isLast ? from.cost * LAST_BREAK_FACTOR : free * free;
      const cost = best[start]!.cost + costOfRoom;
      if (cost <= choice.cost) choice = { cost, start };
    }
    best.push({ cost: choice.cost + place.cost + costOfLine, start: choice.start });
  }

  const lines: string[] = [];
  for (let end = places.length - 1; end > 0; end = best[end]!.start) {
    const start = places[best[end]!.start]!.position;
    lines.push(paragraph.slice(start, places[end]!.position).trimEnd());
  }
  return lines.toReversed();
}

function breakPlaces(paragraph: string, { maxWidth, widthOf }: LineRoom): BreakPlace[] {
  const places: BreakPlace[] = [{ position: 0, widthBefore: 0, widthAfter: 0, cost: 0 }];
  let position = 0;
  let width = 0;
  for (const piece of piecesOf(paragraph)) {
    const word = piece.trimEnd();
    const wordWidth = widthOf(word);
    if (wordWidth > maxWidth) {
      let inWord = position;
      let widthInWord = width;
      for (const letter of splitLetters(word).slice(0, -1)) {
        inWord += letter.length;
        widthInWord += widthOf(letter);
        places.push({
          position: inWord,
          widthBefore: widthInWord,
          widthAfter: widthInWord,
          cost: COST_INSIDE_WORD,
        });
      }
    }
    const widthBefore = width + wordWidth;
    position += piece.length;
    width += widthOf(piece);
    places.push({ position, widthBefore, widthAfter: width, cost: 0 });
  }
  return places;
}
