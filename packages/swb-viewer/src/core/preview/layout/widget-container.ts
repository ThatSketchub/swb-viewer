/** Lets a widget take part in the layout: it knows its own size and has no children. */
import type { ViewNode } from "../../types";
import type { PreviewContext } from "../types";
import type { Limit, Widget } from "../widget";
import { atMost } from "./limits";
import type { LayoutNode } from "./node";

/** For these, a maximum in the layout file is about the line that they draw. */
const HAS_LINE = /(?:ProgressBar|SeekBar|RatingBar)$/;

/** What a node needs to be measured and drawn as this widget. */
export function widgetContainer(
  widget: Widget,
  view: ViewNode,
  context: PreviewContext,
): Pick<LayoutNode, "container" | "draw"> {
  // The widget gets the attributes of the node, because the view around it can add some.
  const inputOf = ({ settings }: LayoutNode) => ({
    view,
    attributes: settings.attributes,
    context,
  });
  return {
    container: {
      measure(node, width, height) {
        if (width.mode === "exactly" && height.mode === "exactly") {
          return { width: width.size, height: height.size };
        }
        if (HAS_LINE.test(node.label)) return widget.measure(inputOf(node), width, height);
        const { maxWidth, maxHeight } = node.settings;
        return widget.measure(inputOf(node), limitTo(width, maxWidth), limitTo(height, maxHeight));
      },
      place() {},
      baseline: (node) => widget.baseline?.(inputOf(node), node.width, node.height) ?? null,
    },
    draw: (node) => widget.draw(inputOf(node), node.width, node.height),
  };
}

function limitTo(limit: Limit, maximum: number): Limit {
  if (maximum === Infinity || limit.mode === "exactly") return limit;
  return atMost(limit.mode === "unlimited" ? maximum : Math.min(limit.size, maximum));
}
