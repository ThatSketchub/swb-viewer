/**
 * Writes a TrueType font. The letters are lines of the same thickness with round ends, so each one
 * is described by the way that the pen goes.
 */

/**
 * A letter by its width and the lines of the pen. A line is a list of points, `x,y`, and of arcs,
 * `(x,y,radiusX,radiusY,from,to)`, whose angles are in degrees and go against the clock. The height
 * 0 is the line that the letters stand on.
 */
export type Letter = readonly [width: number, ...lines: string[]];

export interface FontDescription {
  name: string;
  /** Without spaces. */
  shortName: string;
  thickness: number;
  /** How far the letters reach above and below the line that they stand on. */
  ascent: number;
  descent: number;
  letters: Record<string, Letter>;
}

type Point = readonly [x: number, y: number];

/** The size of the square that a letter is drawn in. All numbers of a font are in this unit. */
const UNITS = 1000;
const ARC_STEP = 15;
const JOIN_STEP = 30;

interface Glyph {
  width: number;
  contours: Point[][];
}

export function fontFile(font: FontDescription): Uint8Array {
  const letters = Object.entries(font.letters)
    .map(([letter, [width, ...lines]]) => ({
      code: letter.codePointAt(0)!,
      glyph: { width, contours: lines.map((line) => outline(penPoints(line), font.thickness / 2)) },
    }))
    .sort((a, b) => a.code - b.code);
  // The first glyph stands for every letter that the font does not have.
  const missing: Glyph = {
    width: 600,
    contours: [frame(60, 0, 540, 700), frame(120, 640, 480, 60)],
  };
  const glyphs = [missing, ...letters.map(({ glyph }) => glyph)];

  const outlines = glyphs.map(glyphData);
  const box = boundsOf(glyphs.flatMap(({ contours }) => contours.flat()));
  return assemble({
    "OS/2": windowsMetrics(font, glyphs, letters[0]!.code, letters.at(-1)!.code),
    cmap: characterMap(letters.map(({ code }) => code)),
    glyf: Buffer.concat(outlines),
    head: header(box),
    hhea: horizontalHeader(font, glyphs, box),
    hmtx: Buffer.concat(
      glyphs.map(({ width, contours }) => words(width, boundsOf(contours.flat()).left)),
    ),
    loca: locations(outlines),
    maxp: limits(glyphs),
    name: names(font),
    post: Buffer.concat([longs(0x00030000, 0), words(-100, 50), longs(0, 0, 0, 0, 0)]),
  });
}

// ---------------------------------------------------------------------------------------------
// From the way of the pen to an outline

function penPoints(line: string): Point[] {
  return (line.match(/\([^)]*\)|\S+/g) ?? []).flatMap((part): Point[] => {
    const numbers = part.replace(/[()]/g, "").split(",").map(Number);
    if (!part.startsWith("(")) return [[numbers[0]!, numbers[1]!]];
    const [x, y, radiusX, radiusY, from, to] = numbers as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    const steps = Math.max(1, Math.round(Math.abs(to - from) / ARC_STEP));
    return Array.from({ length: steps + 1 }, (_, step) => {
      const angle = ((from + ((to - from) * step) / steps) * Math.PI) / 180;
      return [x + radiusX * Math.cos(angle), y + radiusY * Math.sin(angle)];
    });
  });
}

/** Goes along one side of the line, around its end, and back along the other side. */
function outline(points: Point[], radius: number): Point[] {
  const way = points.filter((point, index) => index === 0 || !isSame(point, points[index - 1]!));
  const line =
    way.length === 1
      ? around(way[0]!, radius, 0, 360 - JOIN_STEP)
      : [...oneSide(way, radius), ...oneSide(way.toReversed(), radius)];
  return line.map(([x, y]) => [Math.round(x), Math.round(y)] as const);
}

function isSame([x1, y1]: Point, [x2, y2]: Point): boolean {
  return Math.abs(x1 - x2) < 1 && Math.abs(y1 - y2) < 1;
}

/** The left side of a line, with a half circle around its last point. */
function oneSide(way: Point[], radius: number): Point[] {
  const directions = way.slice(1).map(([x, y], index) => {
    const [beforeX, beforeY] = way[index]!;
    return (Math.atan2(y - beforeY, x - beforeX) * 180) / Math.PI;
  });
  const corners = directions.slice(1).flatMap((direction, index) => {
    const before = directions[index]!;
    const turn = ((direction - before + 540) % 360) - 180;
    const corner = way[index + 1]!;
    // The outer side of a sharp corner is round. Everything else only needs one point.
    if (turn < -JOIN_STEP) return around(corner, radius, before + 90, direction + 90, turn);
    const reach = radius / Math.cos((turn * Math.PI) / 360);
    return [beside(corner, reach, before + 90 + turn / 2)];
  });
  const last = directions.at(-1)!;
  return [
    beside(way[0]!, radius, directions[0]! + 90),
    ...corners,
    ...around(way.at(-1)!, radius, last + 90, last - 90, -180),
  ];
}

function around(
  center: Point,
  radius: number,
  from: number,
  to: number,
  turn = to - from,
): Point[] {
  const steps = Math.ceil(Math.abs(turn) / JOIN_STEP);
  return Array.from({ length: steps + 1 }, (_, step) =>
    beside(center, radius, from + (turn * step) / steps),
  );
}

function beside([x, y]: Point, distance: number, angle: number): Point {
  const radians = (angle * Math.PI) / 180;
  return [x + distance * Math.cos(radians), y + distance * Math.sin(radians)];
}

function frame(left: number, bottom: number, right: number, top: number): Point[] {
  return [
    [left, bottom],
    [left, top],
    [right, top],
    [right, bottom],
  ];
}

interface Bounds {
  left: number;
  bottom: number;
  right: number;
  top: number;
}

function boundsOf(points: Point[]): Bounds {
  if (points.length === 0) return { left: 0, bottom: 0, right: 0, top: 0 };
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return {
    left: Math.min(...xs),
    bottom: Math.min(...ys),
    right: Math.max(...xs),
    top: Math.max(...ys),
  };
}

// ---------------------------------------------------------------------------------------------
// The tables of the file

function words(...values: number[]): Buffer {
  const buffer = Buffer.alloc(values.length * 2);
  values.forEach((value, index) => buffer.writeUInt16BE(value & 0xffff, index * 2));
  return buffer;
}

function longs(...values: number[]): Buffer {
  const buffer = Buffer.alloc(values.length * 4);
  values.forEach((value, index) => buffer.writeUInt32BE(value >>> 0, index * 4));
  return buffer;
}

const ON_THE_LINE = 0x01;
const SHORT_X = 0x02;
const SHORT_Y = 0x04;
const SAME_OR_POSITIVE_X = 0x10;
const SAME_OR_POSITIVE_Y = 0x20;

/** The outline of a glyph. Each point is written as the difference to the one before it. */
function glyphData({ contours }: Glyph): Buffer {
  if (contours.length === 0) return Buffer.alloc(0);
  const points = contours.flat();
  const { left, bottom, right, top } = boundsOf(points);
  const steps = points.map(([x, y], index) => {
    const [beforeX, beforeY] = points[index - 1] ?? [0, 0];
    return [x - beforeX, y - beforeY] as const;
  });
  const flags = steps.map(
    ([x, y]) =>
      ON_THE_LINE | flagOf(x, SHORT_X, SAME_OR_POSITIVE_X) | flagOf(y, SHORT_Y, SAME_OR_POSITIVE_Y),
  );
  let end = -1;
  const ends = contours.map((contour) => (end += contour.length));
  const data = Buffer.concat([
    words(contours.length, left, bottom, right, top, ...ends, 0),
    Buffer.from(flags),
    ...steps.map(([x]) => difference(x)),
    ...steps.map(([, y]) => difference(y)),
  ]);
  return Buffer.concat([data, Buffer.alloc(padding(data.length))]);
}

function flagOf(step: number, isShort: number, isSameOrPositive: number): number {
  if (step === 0) return isSameOrPositive;
  if (Math.abs(step) > 255) return 0;
  return step > 0 ? isShort | isSameOrPositive : isShort;
}

function difference(step: number): Buffer {
  if (step === 0) return Buffer.alloc(0);
  return Math.abs(step) > 255 ? words(step) : Buffer.from([Math.abs(step)]);
}

function locations(outlines: Buffer[]): Buffer {
  let position = 0;
  return longs(0, ...outlines.map((outline) => (position += outline.length)));
}

const CREATED = 3_850_000_000;

function header({ left, bottom, right, top }: Bounds): Buffer {
  return Buffer.concat([
    longs(0x00010000, 0x00010000, 0, 0x5f0f3cf5),
    words(0x000b, UNITS),
    longs(0, CREATED, 0, CREATED),
    words(left, bottom, right, top, 0, 8, 2, 1, 0),
  ]);
}

function horizontalHeader(font: FontDescription, glyphs: Glyph[], box: Bounds): Buffer {
  const widest = Math.max(...glyphs.map(({ width }) => width));
  return Buffer.concat([
    longs(0x00010000),
    words(font.ascent, -font.descent, 0, widest, box.left, 0, box.right, 1, 0, 0),
    words(0, 0, 0, 0, 0, glyphs.length),
  ]);
}

function limits(glyphs: Glyph[]): Buffer {
  const points = Math.max(...glyphs.map(({ contours }) => contours.flat().length));
  const contours = Math.max(...glyphs.map((glyph) => glyph.contours.length));
  return Buffer.concat([
    longs(0x00010000),
    words(glyphs.length, points, contours, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0),
  ]);
}

function windowsMetrics(
  font: FontDescription,
  glyphs: Glyph[],
  firstCode: number,
  lastCode: number,
): Buffer {
  const average = glyphs.reduce((sum, { width }) => sum + width, 0) / glyphs.length;
  const [normalWeight, normalWidth, installable] = [400, 5, 0];
  return Buffer.concat([
    words(4, Math.round(average), normalWeight, normalWidth, installable),
    // The size and the place of small raised and lowered letters, and of the line through a text.
    words(650, 600, 0, 75, 650, 600, 0, 350, 50, 260, 0),
    Buffer.alloc(10),
    longs(1, 0, 0, 0),
    Buffer.from("NONE", "latin1"),
    words(0x40, firstCode, lastCode, font.ascent, -font.descent, 0, font.ascent, font.descent),
    longs(1, 0),
    words(504, 700, 0, 32, 1),
  ]);
}

/** Which glyph belongs to which character, as runs of characters that follow each other. */
function characterMap(codes: number[]): Buffer {
  const runs: { start: number; end: number; firstGlyph: number }[] = [];
  codes.forEach((code, index) => {
    const last = runs.at(-1);
    if (last && code === last.end + 1) last.end = code;
    else runs.push({ start: code, end: code, firstGlyph: index + 1 });
  });
  const segments = [...runs, { start: 0xffff, end: 0xffff, firstGlyph: 0x10000 }];
  const power = Math.floor(Math.log2(segments.length));
  const table = Buffer.concat([
    words(segments.length * 2, 2 ** (power + 1), power, (segments.length - 2 ** power) * 2),
    words(...segments.map(({ end }) => end), 0),
    words(...segments.map(({ start }) => start)),
    words(...segments.map(({ start, firstGlyph }) => firstGlyph - start)),
    words(...segments.map(() => 0)),
  ]);
  return Buffer.concat([words(0, 1, 3, 1), longs(12), words(4, table.length + 6, 0), table]);
}

function names({ name, shortName }: FontDescription): Buffer {
  const texts = new Map([
    [1, name],
    [2, "Regular"],
    [3, `${shortName} 1.0`],
    [4, name],
    [5, "Version 1.0"],
    [6, shortName],
  ]);
  const encoded = [...texts].map(([id, text]) => ({
    id,
    text: Buffer.from(text, "utf16le").swap16(),
  }));
  let position = 0;
  const records = encoded.map(({ id, text }) => {
    const record = words(3, 1, 0x409, id, text.length, position);
    position += text.length;
    return record;
  });
  return Buffer.concat([
    words(0, encoded.length, 6 + encoded.length * 12),
    ...records,
    ...encoded.map(({ text }) => text),
  ]);
}

/** Tables start at a multiple of four. */
function padding(length: number): number {
  return (4 - (length % 4)) % 4;
}

function checksum(data: Buffer): number {
  let sum = 0;
  for (let at = 0; at < data.length; at += 4) sum = (sum + data.readUInt32BE(at)) >>> 0;
  return sum;
}

function assemble(tables: Record<string, Buffer>): Uint8Array {
  const entries = Object.entries(tables).sort(([a], [b]) => (a < b ? -1 : 1));
  const power = Math.floor(Math.log2(entries.length));
  let position = 12 + entries.length * 16;
  const directory: Buffer[] = [];
  const contents: Buffer[] = [];
  for (const [tag, table] of entries) {
    const padded = Buffer.concat([table, Buffer.alloc(padding(table.length))]);
    directory.push(Buffer.from(tag, "latin1"), longs(checksum(padded), position, table.length));
    contents.push(padded);
    position += padded.length;
  }
  const file = Buffer.concat([
    longs(0x00010000),
    words(entries.length, 2 ** power * 16, power, (entries.length - 2 ** power) * 16),
    ...directory,
    ...contents,
  ]);

  // The header holds a number that makes the sum of the whole file always the same.
  const headIndex = entries.findIndex(([tag]) => tag === "head");
  const headPosition = file.readUInt32BE(12 + headIndex * 16 + 8);
  file.writeUInt32BE((0xb1b0afba - checksum(file)) >>> 0, headPosition + 8);
  return new Uint8Array(file);
}
