/** Reads from the file of a TrueType or OpenType font how high its letters are. */
import type { FontMetrics } from "../../text/layout";

/** `ttcf`: a file with several fonts in it. */
const COLLECTION = 0x74746366;
/** A font that sets this bit wants its typographic heights to count. */
const USES_TYPOGRAPHIC_HEIGHTS = 0x80;
/** No real font has a line that is this many times as high as its text size. */
const HIGHEST = 10;

/** Returns `null` for a file that is damaged, or that is no font. */
export function readFontMetrics(bytes: Uint8Array): FontMetrics | null {
  try {
    return readTables(new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength));
  } catch {
    // A place in the file lies behind its end.
    return null;
  }
}

function readTables(file: DataView): FontMetrics | null {
  const tables = findTables(file);
  const head = tables.get("head");
  const hhea = tables.get("hhea");
  if (head === undefined || hhea === undefined) return null;

  const os2 = tables.get("OS/2");
  const isTypographic =
    os2 !== undefined && (file.getUint16(os2 + 62) & USES_TYPOGRAPHIC_HEIGHTS) !== 0;
  const heights = isTypographic ? os2 + 68 : hhea + 4;
  const unitsPerSize = file.getUint16(head + 18);
  const metrics = {
    ascent: file.getInt16(heights) / unitsPerSize,
    descent: -file.getInt16(heights + 2) / unitsPerSize,
    // The highest and the lowest point of all letters
    top: file.getInt16(head + 42) / unitsPerSize,
    bottom: -file.getInt16(head + 38) / unitsPerSize,
  };
  const isPossible = Object.values(metrics).every((height) => Math.abs(height) <= HIGHEST);
  return isPossible && metrics.ascent + metrics.descent > 0 ? metrics : null;
}

/** Where each table of the first font in the file begins. */
function findTables(file: DataView): Map<string, number> {
  const start = file.getUint32(0) === COLLECTION ? file.getUint32(12) : 0;
  const count = file.getUint16(start + 4);
  const tables = new Map<string, number>();
  for (let index = 0; index < count; index++) {
    const entry = start + 12 + index * 16;
    const letters = [0, 1, 2, 3].map((place) => file.getUint8(entry + place));
    tables.set(String.fromCharCode(...letters), file.getUint32(entry + 8));
  }
  return tables;
}
