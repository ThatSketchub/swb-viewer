/**
 * Reads values from data that anybody could have written. A value of the wrong kind counts as
 * missing, so that one odd field cannot stop a project from opening.
 */

export type JsonObject = Record<string, unknown>;

/** Whether the value is an object, and not a list or `null`. */
export function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Returns `undefined` for damaged JSON. */
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(withWholeLetters(text));
  } catch {
    return undefined;
  }
}

/** One letter that JSON writes as a pair of codes, one lonely code of such a pair, or anything else. */
const ESCAPE = /\\(?:u[dD][89abAB]..\\u[dD][c-fC-F]..|(u[dD][89a-fA-F]..)|.)/g;

/**
 * Replaces halves of letters such as `\ud83c`. They cannot be written to a file or a link. A text
 * can only have them as such a code, because nothing else is left of them after it was decoded.
 */
function withWholeLetters(json: string): string {
  if (!/\\u[dD][89a-fA-F]/.test(json)) return json;
  return json.replace(ESCAPE, (escape, half?: string) => (half ? "\\ufffd" : escape));
}

/** Text, also from a number or a switch. */
export function text(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return fallback;
}

/** Text that is not empty, or `null`. */
export function textOrNull(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

/** A number, also when it is saved as text. */
export function number(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

/** A number without its fraction. */
export function integer(value: unknown, fallback = 0): number {
  return Math.trunc(number(value, fallback));
}

/** Colors are signed 32-bit integers, but some files have them as `-1.5658735E7` or unsigned. */
export function color(value: unknown, fallback = 0): number {
  return integer(value, fallback) | 0;
}

/** Sketchware saves most switches as 0 and 1. */
export function flag(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  return fallback;
}

/** An object with a text for every name. It has no names of its own, such as `toString`. */
export function textMap(value: unknown): Record<string, string> {
  const result: Record<string, string> = Object.create(null) as Record<string, string>;
  if (isObject(value)) {
    for (const [key, item] of Object.entries(value)) result[key] = text(item);
  }
  return result;
}
