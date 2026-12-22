import type { ColorInt } from "./types";

/** Turns an Android color number into a CSS color. */
export function cssColor(color: ColorInt): string {
  const bits = color >>> 0;
  const rgb = `#${(bits & 0xffffff).toString(16).padStart(6, "0")}`;
  const alpha = bits >>> 24;
  return alpha === 0xff ? rgb : `${rgb}${alpha.toString(16).padStart(2, "0")}`;
}

/** What projects save for a color that was never chosen: white without any opacity. */
export const NO_COLOR: ColorInt = 0xffffff;
