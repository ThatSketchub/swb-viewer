/** The picture that an author chose for a view, and how it fills the room. */
import { drawDrawable, drawableSize } from "../resources/drawable-shapes";
import type { Drawable } from "../resources/drawables";
import type { Shape } from "../types";
import type { Size, WidgetInput } from "../widget";
import { attribute, colorAttribute } from "./attributes";
import { drawableOf } from "./background";
import type { Area } from "./box";
import { iconInMiddle, type IconName } from "./icons";
import { tintShapes } from "./shapes";

/** Every new image view has this picture, a gray robot. It is no file of the project. */
const STANDARD_PICTURE = "@drawable/default_image";
const STANDARD_PICTURE_SIZE: Size = { width: 48, height: 48 };
/** The gray of the signs that stand for a picture. */
export const STANDARD_PICTURE_COLOR = "#757575";

/** The picture of a view, with the size that it has in the app. */
export interface Picture extends Size {
  /** `null` for a picture that the project does not have. */
  drawable: Drawable | null;
  /** What shows in the place of a picture that is not there. */
  icon: IconName;
}

/** The picture that a view shows, or `null` when the author chose none. */
export function pictureOf(input: WidgetInput): Picture | null {
  const { resName } = input.view.image;
  const saved = resName && resName.toUpperCase() !== "NONE" ? resName.toLowerCase() : null;
  const value = attribute(input, "app:srcCompat", "android:src") ?? (saved && `@drawable/${saved}`);
  if (!value || value === "@null") return null;
  const drawable = drawableOf(input, value);
  const icon = value === STANDARD_PICTURE ? "robot" : "picture";
  return { drawable, icon, ...(drawable ? drawableSize(drawable) : STANDARD_PICTURE_SIZE) };
}

/** The scale type in small letters and without `_`, such as `centercrop`. */
export function scaleTypeOf(input: WidgetInput, standard = "fitcenter"): string {
  // The app only writes the setting for tags without a package name.
  const { view } = input;
  const saved = view.convert.includes(".") ? "" : view.image.scaleType;
  const name = attribute(input, "android:scaleType") ?? saved;
  return name.replaceAll("_", "").toLowerCase() || standard;
}

/** `area` is the view inside its padding. The picture is cut off at the edge of the view. */
export function drawPicture(
  input: WidgetInput,
  area: Area,
  scaleType: string,
  view: Area,
): Shape[] {
  const picture = pictureOf(input);
  if (!picture) return [];
  const place = placePicture(picture, area, scaleType);
  const tint = colorAttribute(input, "android:tint", "app:tint");
  const { drawable } = picture;
  if (!drawable) {
    const size = Math.min(place.width, place.height);
    return [iconInMiddle(picture.icon, place, size, tint ?? STANDARD_PICTURE_COLOR)];
  }
  const shapes = drawDrawable(drawable, place).map((shape) =>
    shape.kind === "image" && !isInside(place, view) ? { ...shape, clip: view } : shape,
  );
  return tint ? tintShapes(shapes, tint) : shapes;
}

function isInside(inner: Area, outer: Area): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

/** Where a picture stands in its room for a value of `android:scaleType`. */
export function placePicture(picture: Size, room: Area, scaleType: string): Area {
  const hasSize = picture.width > 0 && picture.height > 0;
  if (!hasSize || scaleType === "fitxy") return room;
  const scale = scaleFor(scaleType, room.width / picture.width, room.height / picture.height);
  const width = picture.width * scale;
  const height = picture.height * scale;
  const part = partBefore(scaleType);
  return {
    x: room.x + (room.width - width) * part,
    y: room.y + (room.height - height) * part,
    width,
    height,
  };
}

function scaleFor(scaleType: string, widthRatio: number, heightRatio: number): number {
  switch (scaleType) {
    case "center":
    case "matrix":
      return 1;
    case "centercrop":
      return Math.max(widthRatio, heightRatio);
    case "centerinside":
      return Math.min(1, widthRatio, heightRatio);
    default:
      return Math.min(widthRatio, heightRatio);
  }
}

/** How much of the free room is before the picture. */
function partBefore(scaleType: string): number {
  if (scaleType === "fitstart" || scaleType === "matrix") return 0;
  return scaleType === "fitend" ? 1 : 0.5;
}
