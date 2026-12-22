/** Simple icons, drawn for this viewer. Each one fits into a square of 24 by 24. */
import type { CssColor, Shape } from "../types";
import type { Area } from "./box";

interface Icon {
  d: string;
  /** The width of the lines. An icon without it is a filled shape. */
  line?: number;
}

const ICON_SIZE = 24;

const ICONS = {
  tick: { d: "M5 12.5L10 17.5L19 7", line: 2 },
  cross: { d: "M7 7L17 17M17 7L7 17", line: 2 },
  caret: { d: "M7 10H17L12 15Z" },
  previous: { d: "M15 6L9 12L15 18", line: 2 },
  next: { d: "M9 6L15 12L9 18", line: 2 },
  search: { d: "M16 10a6 6 0 1 1-12 0a6 6 0 0 1 12 0M14.5 14.5L20 20", line: 2 },
  star: {
    d: "M12 2.5L14.5 9.5L21.9 9.7L16 14.2L18.1 21.3L12 17.1L5.9 21.3L8 14.2L2.1 9.7L9.5 9.5Z",
  },
  circle: { d: "M20 12a8 8 0 1 1-16 0a8 8 0 0 1 16 0" },
  square: { d: "M5 5H19V19H5Z" },
  triangle: { d: "M12 4L21 19H3Z" },
  keyboard: { d: "M3 7H21V17H3ZM6 10.5H18M8 14H16", line: 1.5 },
  robot: {
    d:
      "M13.3 2.1a1.3 1.3 0 1 1-2.6 0a1.3 1.3 0 0 1 2.6 0M11.5 3H12.5V5H11.5Z" +
      "M7.5 5H16.5A1.5 1.5 0 0 1 18 6.5V10H6V6.5A1.5 1.5 0 0 1 7.5 5Z" +
      "M10.6 7.6a1.1 1.1 0 1 0-2.2 0a1.1 1.1 0 0 0 2.2 0" +
      "M15.6 7.6a1.1 1.1 0 1 0-2.2 0a1.1 1.1 0 0 0 2.2 0" +
      "M6 11H18V17.5A1.2 1.2 0 0 1 16.8 18.7H7.2A1.2 1.2 0 0 1 6 17.5Z" +
      "M3 11H5V16.5H3ZM19 11H21V16.5H19ZM8 18.7H10.5V22.7H8ZM13.5 18.7H16V22.7H13.5Z",
  },
  picture: {
    d: "M4 5H20V19H4ZM4 16L9 11L13 15L15.5 12.5L20 17M16.8 8.5a1.3 1.3 0 1 1-2.6 0a1.3 1.3 0 0 1 2.6 0",
    line: 1.5,
  },
  play: { d: "M8 5V19L19 12Z" },
  globe: {
    d: "M21 12a9 9 0 1 1-18 0a9 9 0 0 1 18 0M3 12H21M12 3C16 7 16 17 12 21C8 17 8 7 12 3",
    line: 1.5,
  },
  pin: {
    d: "M12 21C8 16 5.5 13 5.5 9.5a6.5 6.5 0 0 1 13 0C18.5 13 16 16 12 21ZM14.5 9.5a2.5 2.5 0 1 1-5 0a2.5 2.5 0 0 1 5 0",
    line: 1.5,
  },
  megaphone: { d: "M4 10V14H7L15 18V6L7 10ZM18 9C19.5 10.5 19.5 13.5 18 15", line: 1.5 },
  camera: {
    d: "M4 7H8L10 5H14L16 7H20V19H4ZM15.5 13a3.5 3.5 0 1 1-7 0a3.5 3.5 0 0 1 7 0",
    line: 1.5,
  },
  motion: { d: "M4 4H20V20H4ZM7 17C13 17 11 7 17 7", line: 1.5 },
  person: { d: "M16 8a4 4 0 1 1-8 0a4 4 0 0 1 8 0M4 20C4 16 8 14 12 14C16 14 20 16 20 20Z" },
  pages: { d: "M8 4H20V16H8ZM4 8V20H16", line: 1.5 },
  puzzle: { d: "M4 9H9V7a2 2 0 0 1 4 0V9H18V13a2 2 0 0 1 0 4V20H4Z", line: 1.5 },
} satisfies Record<string, Icon>;

/** The names of the signs that this package draws itself. */
export type IconName = keyof typeof ICONS;

/** Draws an icon in a square with its top left corner at `x`, `y`. */
export function icon(name: IconName, x: number, y: number, size: number, color: CssColor): Shape {
  const { d, line }: Icon = ICONS[name];
  const paint = line === undefined ? { fill: color } : { stroke: color, strokeWidth: line };
  return { kind: "path", d, x, y, scale: size / ICON_SIZE, ...paint };
}

/** Draws an icon in the middle of an area. */
export function iconInMiddle(name: IconName, area: Area, size: number, color: CssColor): Shape {
  const x = area.x + (area.width - size) / 2;
  const y = area.y + (area.height - size) / 2;
  return icon(name, x, y, size, color);
}
