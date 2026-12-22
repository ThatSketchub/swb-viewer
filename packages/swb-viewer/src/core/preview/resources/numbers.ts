/** Reads numbers and sizes from XML attributes. */
import { PIXELS_PER_DP } from "../../text/measure";

export { PIXELS_PER_DP };

const DP_PER_UNIT: ReadonlyMap<string, number> = new Map([
  ["", 1],
  ["dp", 1],
  ["dip", 1],
  ["sp", 1],
  ["px", 1 / PIXELS_PER_DP],
  ["pt", 160 / 72],
  ["in", 160],
  ["mm", 160 / 25.4],
]);

/** No number in a layout is this long. The limit keeps the search below short. */
const MAX_LENGTH = 32;

/** Reads a size such as `12.5dp` and gives it in dp. */
export function parseDimension(text: string | undefined): number | null {
  if (!text || text.length > MAX_LENGTH) return null;
  const match = /^([+-]?(?:\d+\.?\d*|\.\d+))([a-z]*)$/.exec(text.trim());
  const factor = match && DP_PER_UNIT.get(match[2]!);
  return factor ? Number(match[1]) * factor : null;
}

/** Reads a number as Java writes it, or gives `null`. */
export function parseNumber(text: string | undefined): number | null {
  if (!text || text.length > MAX_LENGTH) return null;
  return /^[+-]?(?:\d+\.?\d*|\.\d+)f?$/.test(text.trim()) ? Number.parseFloat(text) : null;
}

/** Keeps a number inside its limits, and replaces anything that is not a number. */
export function clamp(value: number, lowest: number, highest: number, fallback = lowest): number {
  return Number.isFinite(value) ? Math.min(highest, Math.max(lowest, value)) : fallback;
}

/** Writes 5000 as `5,000`, for the notes that people read. */
export function formatCount(count: number): string {
  return count.toLocaleString("en-US");
}
