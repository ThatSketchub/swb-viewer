import type { VectorPicture } from "../tools/vector-picture.ts";

const LEAF = "#2E7D52";
const WATER = "#3A86C8";
const SUN = "#E0A030";
const GRAY = "#6B7A70";
const WHITE = "#FFFFFF";

const icon = (...paths: [color: string, data: string][]): VectorPicture => ({
  paths: paths.map(([color, data]) => ({ color, data })),
});

/** By the name of the picture in the project. */
export const icons: Record<string, VectorPicture> = {
  ic_add: icon([
    WHITE,
    "M12 4a1.4 1.4 0 0 1 1.4 1.4v5.2h5.2a1.4 1.4 0 0 1 0 2.8h-5.2v5.2a1.4 1.4 0 0 1-2.8 0v-5.2H5.4a1.4 1.4 0 0 1 0-2.8h5.2V5.4A1.4 1.4 0 0 1 12 4z",
  ]),
  ic_drop: icon(
    [WATER, "M12 2.5C9.2 6.2 5.5 10.6 5.5 15a6.5 6.5 0 0 0 13 0C18.5 10.6 14.8 6.2 12 2.5z"],
    [
      WHITE,
      "M8.4 14.6a.8.8 0 0 0-.8.9 4.6 4.6 0 0 0 3.6 4 .8.8 0 1 0 .3-1.6 3 3 0 0 1-2.3-2.6.8.8 0 0 0-.8-.7z",
    ],
  ),
  ic_leaf: icon(
    [LEAF, "M20.5 3.5C11 3 4 7.4 4 14c0 3.4 2.6 6 6 6 6.6 0 11-7 10.5-16.5z"],
    [
      WHITE,
      "M4.3 20.7a1 1 0 0 1-1.4-1.4C6 15 9.8 11.6 14.6 9.2a.8.8 0 0 1 .7 1.4C10.9 13.2 7.4 16.6 4.3 20.7z",
    ],
  ),
  ic_bulb: icon(
    [SUN, "M12 2.5a7 7 0 0 0-4 12.7c.7.5 1 1.2 1 2v.3h6v-.3c0-.8.3-1.5 1-2A7 7 0 0 0 12 2.5z"],
    [GRAY, "M9 18.7h6v.8a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2z"],
  ),
  ic_sliders: icon([
    GRAY,
    "M3 6h9.2a3 3 0 0 1 5.6 0H21v2h-3.2a3 3 0 0 1-5.6 0H3zM3 16h3.2a3 3 0 0 1 5.6 0H21v2h-9.2a3 3 0 0 1-5.6 0H3z",
  ]),
};
