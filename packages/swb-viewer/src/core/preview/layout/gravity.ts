/** Android's gravity: a number that says on which sides something stands. */

/** `fill` makes something as large as the space, and `null` means that nothing was said. */
export type Alignment = "start" | "center" | "end" | "fill" | null;

const NAMES: ReadonlyMap<string, number> = new Map([
  ["top", 0x30],
  ["bottom", 0x50],
  ["left", 0x03],
  ["right", 0x05],
  ["start", 0x03],
  ["end", 0x05],
  ["center_vertical", 0x10],
  ["fill_vertical", 0x70],
  ["center_horizontal", 0x01],
  ["fill_horizontal", 0x07],
  ["center", 0x11],
  ["fill", 0x77],
]);

/** Reads a value such as `bottom|end`. The result is 0 when it has no known name in it. */
export function parseGravity(text: string): number {
  return text
    .split("|")
    .reduce((gravity, name) => gravity | (NAMES.get(name.trim().toLowerCase()) ?? 0), 0);
}

/** Where a view stands from the left to the right. `null` when the gravity does not say. */
export function horizontalAlignment(gravity: number): Alignment {
  return readAlignment(gravity);
}

/** Where a view stands from the top to the bottom. `null` when the gravity does not say. */
export function verticalAlignment(gravity: number): Alignment {
  return readAlignment(gravity >> 4);
}

/** One bit says that there is a gravity at all, and the next two pull to the start and the end. */
function readAlignment(bits: number): Alignment {
  switch (bits & 7) {
    case 1:
      return "center";
    case 3:
      return "start";
    case 5:
      return "end";
    case 7:
      return "fill";
    default:
      return null;
  }
}

/** Where something stands in a space that begins at 0. */
export function align(
  alignment: Alignment,
  space: number,
  size: number,
  marginBefore: number,
  marginAfter: number,
): number {
  switch (alignment) {
    case "center":
      return (space - size) / 2 + marginBefore - marginAfter;
    case "end":
      return space - size - marginAfter;
    default:
      return marginBefore;
  }
}
