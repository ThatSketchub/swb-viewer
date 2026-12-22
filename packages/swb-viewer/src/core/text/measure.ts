/** Measures text. Everything is in dp, which is the same as a CSS pixel. */

/** 500 is what Android calls `sans-serif-medium`. Buttons and titles have it. */
export type FontWeight = 400 | 500 | 700;

/** What decides how wide a text is. */
export interface TextStyle {
  size: number;
  /** 400 when left out. */
  weight?: FontWeight;
  italic?: boolean;
  /** A CSS font family. The Android system font when left out. */
  family?: string;
}

/** Tells how wide texts are, in dp. */
export interface TextMeasurer {
  /** How far the text moves the cursor, including the space around each letter. */
  advance(text: string, style: TextStyle): number;
  /** The width from the left edge of the first letter to the right edge of the last one. */
  ink(text: string, style: TextStyle): number;
}

/** The family name of the bundled copy of Roboto, the font that Android draws text with. */
export const SYSTEM_FONT = "Swb Roboto";

/**
 * The bundled Roboto, and other fonts for the letters that it does not have. `drawing.css` has the
 * same list.
 */
export const SYSTEM_FONT_STACK = `"${SYSTEM_FONT}", Roboto, "Noto Sans", "Helvetica Neue", Arial, sans-serif`;

/** For texts whose letters are all equally wide. Android has a font of its own for them. */
export const MONOSPACE_FONT_STACK = `"Droid Sans Mono", "Roboto Mono", Menlo, Consolas, monospace`;
/** The width of a letter of Android's font, as a part of the text size. Other fonts differ. */
const MONOSPACE_WIDTH = 0.6001;

/** A text style as the `font` of CSS. */
export function cssFont(style: TextStyle): string {
  const slant = style.italic ? "italic " : "";
  return `${slant}${style.weight ?? 400} ${style.size}px ${style.family ?? SYSTEM_FONT_STACK}`;
}

/** Phones with a width of 360 dp have three pixels per dp. */
export const PIXELS_PER_DP = 3;
/** Numbers that should be whole can be off by this much after adding them up. */
const TOLERANCE = 0.01;

/**
 * Android makes every letter a whole number of pixels wide. In scripts whose letters change their
 * form beside each other, the width of a single letter says nothing.
 */
function hasWholePixels(letter: string): boolean {
  return letter < "\u0530" || (letter >= "\u1e00" && letter <= "\u206f");
}

/** Whether a text may be spread to its measured width without tearing joined letters apart. */
export function canSpread(text: string): boolean {
  const letters = Array.from(text);
  return letters.length > 1 && letters.every(hasWholePixels);
}

/** An emoji can end with signs that change it, for example the color of its skin. */
const EMOJI_SIGNS = "\\ufe0f?\\u20e3?\\p{Emoji_Modifier}?";
/** A flag, or one or more joined pictures. */
const EMOJI =
  "\\p{Regional_Indicator}{2}|" +
  `(?:\\p{Emoji_Presentation}|\\p{Emoji}\\ufe0f)${EMOJI_SIGNS}(?:\\u200d\\p{Emoji}${EMOJI_SIGNS})*`;
/** The font of the system draws "fi" and "fl" as one letter, and a phone rounds them as one. */
const SYSTEM_LETTERS = new RegExp(`${EMOJI}|f[il]|[^]`, "gu");
/** In other fonts it is not known which letters belong together. */
const OTHER_LETTERS = new RegExp(`${EMOJI}|[^]`, "gu");

function lettersOf(text: string, { family }: TextStyle): string[] {
  return text.match(family === undefined ? SYSTEM_LETTERS : OTHER_LETTERS) ?? [];
}

function isEmoji(letter: string): boolean {
  return /^\p{Emoji_Presentation}|\ufe0f/u.test(letter);
}

/** All emoji of Android are equally wide. This is a part of the text size. */
const EMOJI_WIDTH = 1.245;

/** Android has the width of a letter in parts of 64 of a pixel, and rounds that to whole pixels. */
function toWholePixels(width: number): number {
  const parts = Math.round(width * PIXELS_PER_DP * 64 + TOLERANCE);
  return Math.round(parts / 64) / PIXELS_PER_DP;
}

/**
 * The text size in the canvas. Browsers round the edges of letters to whole pixels, which matters
 * less when the letters are large. Chrome measures text above 256 pixels less exactly.
 */
const CANVAS_TEXT_SIZE = 250;
const CACHE_LIMIT = 20_000;

/** Where a text starts and ends. All numbers count from the place where it is drawn. */
interface Extent {
  /** Where the next text would start. */
  advance: number;
  /** The edges of what can be seen. */
  left: number;
  right: number;
}

/**
 * Measures with a canvas, so it needs a browser. The numbers are only right once the font has
 * loaded, so make a new measurer after that.
 */
export function createCanvasMeasurer(): TextMeasurer {
  const context = createCanvas().getContext("2d");
  if (!context) throw new Error("This browser cannot measure text.");
  const cache = new Map<string, Extent>();
  let font = "";

  const measure = (text: string, style: TextStyle): Extent => {
    const css = cssFont({ ...style, size: CANVAS_TEXT_SIZE });
    const key = `${css}\n${text}`;
    let extent = cache.get(key);
    if (!extent) {
      if (css !== font) {
        context.font = css;
        font = css;
      }
      const metrics = context.measureText(text);
      extent = {
        advance: metrics.width,
        left: -metrics.actualBoundingBoxLeft,
        right: metrics.actualBoundingBoxRight,
      };
      if (cache.size >= CACHE_LIMIT) cache.clear();
      cache.set(key, extent);
    }
    const scale = style.size / CANVAS_TEXT_SIZE;
    return {
      advance: extent.advance * scale,
      left: extent.left * scale,
      right: extent.right * scale,
    };
  };

  /** A letter as it is on a phone, where most of them are a whole number of pixels wide. */
  const onPhone = (letter: string, style: TextStyle): Extent => {
    const { size, family } = style;
    if (isEmoji(letter)) return { advance: size * EMOJI_WIDTH, left: 0, right: size * EMOJI_WIDTH };

    const { advance, left, right } = measure(letter, style);
    const isMonospace = family === MONOSPACE_FONT_STACK && advance > 0;
    const width = isMonospace ? size * MONOSPACE_WIDTH : advance;
    // The canvas has rounded the edges outwards, so a letter can end almost one of its pixels sooner.
    const canvasPixel = (0.99 * size) / CANVAS_TEXT_SIZE;
    return {
      advance: hasWholePixels(letter) ? toWholePixels(width) : width,
      left: left + canvasPixel,
      right: right - canvasPixel,
    };
  };

  /** How much wider these letters are on a phone than in this browser. */
  const widerOnPhone = (letters: readonly string[], style: TextStyle) =>
    letters.reduce(
      (sum, letter) => sum + onPhone(letter, style).advance - measure(letter, style).advance,
      0,
    );

  /**
   * Android counts every pixel that a letter touches, first for each letter by itself and then for
   * the whole text. Only the letters at the two ends matter.
   */
  const ink = (text: string, style: TextStyle) => {
    const { left, right } = measure(text, style);
    const visible = lettersOf(text.trim(), style);
    if (right <= left || visible.length === 0) return 0;

    const spaces = lettersOf(text.slice(0, text.length - text.trimStart().length), style);
    const first = visible[0]!;
    const last = visible.at(-1)!;
    // Where the first and the last letter are drawn.
    const start = left - measure(first, style).left + widerOnPhone(spaces, style);
    const end =
      right -
      measure(last, style).right +
      widerOnPhone(spaces, style) +
      widerOnPhone(visible.slice(0, -1), style);

    const firstPixel = Math.floor(onPhone(first, style).left * PIXELS_PER_DP);
    const lastPixel = Math.ceil(onPhone(last, style).right * PIXELS_PER_DP);
    const from = Math.floor(start * PIXELS_PER_DP + firstPixel + TOLERANCE);
    const to = Math.ceil(end * PIXELS_PER_DP + lastPixel - TOLERANCE);
    return (to - from) / PIXELS_PER_DP;
  };

  return {
    advance: (text, style) =>
      measure(text, style).advance + widerOnPhone(lettersOf(text, style), style),
    ink,
  };
}

function createCanvas(): HTMLCanvasElement | OffscreenCanvas {
  if (typeof document !== "undefined") return document.createElement("canvas");
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(1, 1);
  throw new Error(
    "createCanvasMeasurer() needs a browser. In Node.js, pass a TextMeasurer of your own.",
  );
}
