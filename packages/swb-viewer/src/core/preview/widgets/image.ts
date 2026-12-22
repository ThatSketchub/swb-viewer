/** Views and buttons that show a picture. */
import type { Limit, Insets, Size, Widget, WidgetInput } from "../widget";
import { flagAttribute, numberAttribute, sizeAttribute } from "./attributes";
import { chosenBackground, drawChosenBackground } from "./background";
import { areaInside, evenPadding, fit, NO_SIZE, paddingOf, sizeAround } from "./box";
import { standardButton } from "./button";
import { simpleClassName } from "./class-name";
import { drawPicture, pictureOf, scaleTypeOf } from "./picture";

/** A picture of the project. */
export const imageView: Widget = {
  measure(input, width, height) {
    const padding = paddingOf(input);
    const size = measurePicture(input, padding, width, height);
    // Views that are always square are popular for galleries.
    const isSquare = simpleClassName(input.view).startsWith("Square");
    const ratio = numberAttribute(input, "app:hwRatio") ?? (isSquare ? 1 : null);
    return ratio === null || ratio <= 0
      ? size
      : { ...size, height: fit(size.width * ratio, height) };
  },
  draw(input, width, height) {
    const area = areaInside(width, height, paddingOf(input));
    return [
      ...drawChosenBackground(input, width, height),
      ...drawPicture(input, area, scaleTypeOf(input), { x: 0, y: 0, width, height }),
    ];
  },
};

function measurePicture(input: WidgetInput, padding: Insets, width: Limit, height: Limit): Size {
  const picture = pictureOf(input);
  const isAdjusted =
    flagAttribute(input, "android:adjustViewBounds") &&
    picture &&
    picture.width > 0 &&
    picture.height > 0;
  return isAdjusted
    ? adjustedSize(input, picture, padding, width, height)
    : sizeAround(input, picture ?? NO_SIZE, padding, width, height);
}

/** With `adjustViewBounds`, a side that is free follows the shape of the picture. */
function adjustedSize(
  input: WidgetInput,
  picture: Size,
  padding: Insets,
  width: Limit,
  height: Limit,
): Size {
  const ratio = picture.width / picture.height;
  const besides = padding.left + padding.right;
  const above = padding.top + padding.bottom;
  const largestWidth = sizeAttribute(input, "android:maxWidth") ?? Infinity;
  const largestHeight = sizeAttribute(input, "android:maxHeight") ?? Infinity;
  const fitWidth = (wanted: number) => fit(Math.min(wanted, largestWidth), width);
  const fitHeight = (wanted: number) => fit(Math.min(wanted, largestHeight), height);

  let finalWidth = fitWidth(picture.width + besides);
  let finalHeight = fitHeight(picture.height + above);
  if (width.mode !== "exactly") {
    const wanted = Math.max(0, finalHeight - above) * ratio + besides;
    if (height.mode === "exactly") finalWidth = fitWidth(wanted);
    if (wanted <= finalWidth) return { width: wanted, height: finalHeight };
  }
  if (height.mode !== "exactly") {
    const wanted = Math.max(0, finalWidth - besides) / ratio + above;
    if (width.mode === "exactly") finalHeight = fitHeight(wanted);
    finalHeight = Math.min(finalHeight, wanted);
  }
  return { width: finalWidth, height: finalHeight };
}

/** The background of a button also brings the room around the picture. */
const BUTTON_PADDING = evenPadding(16);

/** A picture on a button. */
export const imageButton: Widget = {
  measure: (input, width, height) => measurePicture(input, buttonPadding(input), width, height),
  draw(input, width, height) {
    const area = areaInside(width, height, buttonPadding(input));
    const view = { x: 0, y: 0, width, height };
    return [
      ...(chosenBackground(input)
        ? drawChosenBackground(input, width, height)
        : [standardButton(input, width, height)]),
      ...drawPicture(input, area, scaleTypeOf(input, "center"), view),
    ];
  },
};

function buttonPadding(input: WidgetInput): Insets {
  return chosenBackground(input) ? paddingOf(input) : paddingOf(input, BUTTON_PADDING);
}
