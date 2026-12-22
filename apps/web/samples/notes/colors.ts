/** The colors of the app, as they are in its file colors.xml. */
export const COLORS = {
  colorPrimary: "#2E7D52",
  colorPrimaryDark: "#1F5C3B",
  colorAccent: "#E0A030",
  colorControlHighlight: "#C9DFD0",
  colorControlNormal: "#5F7A69",
  leaf: "#2E7D52",
  leaf_light: "#DDEFE3",
  water: "#3A86C8",
  paper: "#F7F5EF",
  card: "#FFFFFF",
  line: "#DAD7CC",
  ink: "#26332B",
  ink_light: "#6B7A70",
  warning: "#C4532D",
} as const;

type ColorName = keyof typeof COLORS;

/** The number that Sketchware saves for a color. */
export function colorNumber(name: ColorName): number {
  return parseInt(`FF${COLORS[name].slice(1)}`, 16) | 0;
}

/** The color as it is written in a block. */
export function colorCode(name: ColorName): string {
  return `0xFF${COLORS[name].slice(1)}`;
}

/** The color of a text. Sketchware Pro saves the number and the name. */
export function textIn(name: ColorName) {
  return { textColor: colorNumber(name), resTextColor: `@color/${name}` };
}

/** The color behind a view. */
export function on(name: ColorName) {
  return { backgroundColor: colorNumber(name), backgroundResColor: `@color/${name}` };
}
