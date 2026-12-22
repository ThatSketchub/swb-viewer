/**
 * The colors of the built-in blocks, and what Sketchware Pro makes of each one in its two themes: it
 * moves the hue a little towards the main color of the theme.
 *
 * The main colors here are the app's own, `#006493` for light and `#8dcdff` for dark. A phone with
 * Android 12 or later takes them from its wallpaper, so the blocks on it can look a little different.
 */
export const BLOCK_COLORS = {
  // The classic blocks, and most of the others
  "#4a6cd4": { light: "#0674cf", dark: "#0674cf" },
  "#2ca5e2": { light: "#32a4e3", dark: "#32a4e4" },
  "#cc5b22": { light: "#d05546", dark: "#d05546" },
  "#ee7d16": { light: "#f77542", dark: "#f77542" },
  "#e1a92a": { light: "#ccb12e", dark: "#ccb12e" },
  "#5cb722": { light: "#00bb5a", dark: "#00bb5a" },
  "#23b9a9": { light: "#0fb8be", dark: "#0fb8be" },
  "#a1887f": { light: "#a18784", dark: "#a18784" },
  "#7c83db": { light: "#6389da", dark: "#6389da" },
  "#c88330": { light: "#bb8a25", dark: "#bb8a25" },

  // Only blocks that Sketchware Pro added
  "#2aa4e2": { light: "#2fa3e3", dark: "#30a3e3" },
  "#29a7e4": { light: "#31a6e6", dark: "#31a6e6" },
  "#cc5b21": { light: "#d05545", dark: "#d05545" },
  "#ee7d15": { light: "#f77542", dark: "#f77542" },
  "#e1a928": { light: "#ccb12c", dark: "#ccb12c" },
  "#5cb721": { light: "#00bb59", dark: "#00bb59" },
  "#8a55d7": { light: "#6d5ee3", dark: "#6d5ee3" },
  "#493f5a": { light: "#42415c", dark: "#42415c" },
} as const;

/** One of the original colors, before the theme changes it. */
export type BlockColor = keyof typeof BLOCK_COLORS;
