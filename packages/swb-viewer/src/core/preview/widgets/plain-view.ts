/** Views without any content of their own. */
import type { Widget } from "../widget";
import { drawChosenBackground } from "./background";
import { fill, minimumSize } from "./box";

/** Shows only its background. It takes all the room, so authors use it for lines and colors. */
export const plainView: Widget = {
  measure(input, width, height) {
    const smallest = minimumSize(input);
    return { width: fill(width, smallest.width), height: fill(height, smallest.height) };
  },
  draw: (input, width, height) => drawChosenBackground(input, width, height),
};

/** Only keeps some room free. */
export const emptyView: Widget = {
  measure: (_input, width, height) => ({
    width: width.mode === "exactly" ? width.size : 0,
    height: height.mode === "exactly" ? height.size : 0,
  }),
  draw: () => [],
};
