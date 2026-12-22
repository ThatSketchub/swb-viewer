/** Reads references such as `@color/accent`, `@android:color/white` and `?attr/colorPrimary`. */

/** What a value such as `@color/accent` points to. */
export interface ResourceReference {
  /** `color` in `@color/accent`, and `attr` for everything that starts with a question mark. */
  type: string;
  name: string;
  /** Whether it belongs to Android and not to the app. */
  isAndroid: boolean;
}

const MAX_LENGTH = 200;

/** Reads `@type/name` or `?attr/name`, or gives `null` for every other text. */
export function parseReference(value: string): ResourceReference | null {
  if (value.length > MAX_LENGTH) return null;
  const match = /^([@?])[+*]?(?:([\w.]+):)?(?:(\w+)\/)?([\w.-]+)$/.exec(value.trim());
  if (!match) return null;
  const [, sign, owner, type, name = ""] = match;
  if (sign === "@" && !type) return null;
  return { type: sign === "?" ? "attr" : type!, name, isAndroid: owner === "android" };
}

/** The name in `@drawable/name`, or `null` for any other value. */
export function drawableName(value: string): string | null {
  const reference = parseReference(value);
  return reference?.type === "drawable" && !reference.isAndroid ? reference.name : null;
}
