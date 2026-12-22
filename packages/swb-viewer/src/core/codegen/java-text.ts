/** What Java does with texts, numbers and maps, where the generated code depends on it. */

/** Writes a number the way Java writes a `float`: `0.5`, `10.0` or `1.0E-4`. */
export function javaFloatText(value: number): string {
  const float = Math.fround(value);
  if (!Number.isFinite(float)) return Number.isNaN(float) ? "NaN" : `${float}`;
  if (float === 0) return Object.is(float, -0) ? "-0.0" : "0.0";

  const shortest = shortestFloatText(float);
  const [mantissa = "", exponent = "0"] = shortest.split("e");
  const isPlain = Number(exponent) >= -3 && Number(exponent) < 7;
  return isPlain
    ? withFraction(`${Number(shortest)}`)
    : `${withFraction(mantissa)}E${Number(exponent)}`;
}

/** The fewest digits that still tell this `float` from its neighbors, as `1.5e+0`. */
function shortestFloatText(float: number): string {
  const enoughDigits = 9;
  for (let digits = 1; digits < enoughDigits; digits++) {
    const text = float.toExponential(digits - 1);
    if (Math.fround(Number(text)) === float) return text;
  }
  return float.toExponential(enoughDigits - 1);
}

function withFraction(digits: string): string {
  return digits.includes(".") ? digits : `${digits}.0`;
}

/** Removes spaces and control characters at both ends, but no other white space of Unicode. */
export function javaTrim(text: string): string {
  let start = 0;
  let end = text.length;
  while (start < end && text.charCodeAt(start) <= 0x20) start++;
  while (end > start && text.charCodeAt(end - 1) <= 0x20) end--;
  return text.slice(start, end);
}

/** Puts keys in the order in which a Java `HashMap` lists them. */
export function inHashMapOrder(keys: readonly string[]): string[] {
  let bucketCount = 16;
  while (keys.length > bucketCount * 0.75) bucketCount *= 2;

  const bucketOf = (key: string) => {
    const hash = javaHashCode(key);
    return (hash ^ (hash >>> 16)) & (bucketCount - 1);
  };
  return keys
    .map((key) => ({ key, bucket: bucketOf(key) }))
    .sort((a, b) => a.bucket - b.bucket)
    .map(({ key }) => key);
}

function javaHashCode(text: string): number {
  let hash = 0;
  for (let at = 0; at < text.length; at++) hash = (Math.imul(31, hash) + text.charCodeAt(at)) | 0;
  return hash;
}
