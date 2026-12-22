/** The round pictures that many apps show for people. */
import { drawDrawable } from "../resources/drawable-shapes";
import type { Shape } from "../types";
import type { Widget } from "../widget";
import { colorAttribute, flagAttribute, sizeAttribute } from "./attributes";
import { drawChosenBackground } from "./background";
import { areaInside, NO_SIZE, paddingOf, sizeAround, type Area } from "./box";
import { iconInMiddle } from "./icons";
import { pictureOf, placePicture, STANDARD_PICTURE_COLOR, type Picture } from "./picture";
import { borderInside, circle } from "./shapes";

/** The round pictures of the library "CircleImageView". They always fill their circle. */
export const circleImageView: Widget = {
  measure: (input, width, height) =>
    sizeAround(input, pictureOf(input) ?? NO_SIZE, paddingOf(input), width, height),
  draw(input, width, height) {
    const shapes = drawChosenBackground(input, width, height);
    const area = areaInside(width, height, paddingOf(input));
    const side = Math.min(area.width, area.height);
    const picture = pictureOf(input);
    if (!picture || side <= 0) return shapes;

    const square = {
      x: area.x + (area.width - side) / 2,
      y: area.y + (area.height - side) / 2,
      width: side,
      height: side,
    };
    const border = sizeAttribute(input, "app:civ_border_width") ?? 0;
    const isBorderOnTop = flagAttribute(input, "app:civ_border_overlay") ?? false;
    const inset = isBorderOnTop ? 0 : Math.min(border, side / 2);
    const inner = insetBy(square, inset);
    const behind = colorAttribute(input, "app:civ_circle_background_color");
    const middle = { x: square.x + side / 2, y: square.y + side / 2 };
    if (behind) shapes.push(circle(middle.x, middle.y, inner.width / 2, behind));
    shapes.push(...drawInCircle(picture, inner));
    if (border > 0) {
      const color = colorAttribute(input, "app:civ_border_color") ?? "#000000";
      shapes.push(borderInside(square, side / 2, Math.min(border, side / 2), color));
    }
    return shapes;
  },
};

function insetBy({ x, y, width, height }: Area, inset: number): Area {
  return { x: x + inset, y: y + inset, width: width - inset * 2, height: height - inset * 2 };
}

function drawInCircle(picture: Picture, area: Area): Shape[] {
  const place = placePicture(picture, area, "centercrop");
  const { drawable } = picture;
  const clip = { ...area, radius: area.width / 2 };
  if (!drawable) return [iconInMiddle(picture.icon, area, area.width, STANDARD_PICTURE_COLOR)];
  return drawDrawable(drawable, place).map((shape) =>
    shape.kind === "image" ? { ...shape, clip } : shape,
  );
}
